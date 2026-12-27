(() => {
    const canvas = document.getElementById('world3d');
    if (!canvas || !window.THREE) return;

    const state = typeof getGameState === 'function'
        ? getGameState()
        : { zone: 1, knifeLevel: 1, boatLevel: 1, rodLevel: 1, inventory: [] };

    const isKitchen = document.title.includes('Nhà Bếp') || location.href.includes('kitchen');

    // =========================================================
    // KHỞI TẠO RENDERER CHẤT LƯỢNG CAO (PBR + SHADOWS + ACES)
    // =========================================================
    const scene = new THREE.Scene();
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);

    function resize() {
        const w = canvas.clientWidth || window.innerWidth;
        const h = canvas.clientHeight || window.innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();

    // =========================================================
    // PHẦN A: NHÀ BẾP 3D (THỚT GỖ, CÁ CHI TIẾT, BÀN TAY & DAO 4 CẤP)
    // =========================================================
    if (isKitchen) {
        scene.background = new THREE.Color(0x1f140e);
        scene.fog = new THREE.FogExp2(0x1f140e, 0.045);

        camera.position.set(0.3, 4.3, 4.6);
        camera.lookAt(0, 0.35, 0);

        // Hệ thống ánh sáng Studio bếp ấm áp + viền xanh lạnh tạo khối
        scene.add(new THREE.HemisphereLight(0xffe0b2, 0x261710, 0.9));

        const mainLamp = new THREE.SpotLight(0xffdca8, 3.2, 20, Math.PI / 4, 0.5, 1);
        mainLamp.position.set(1.5, 5.5, 2.5);
        mainLamp.castShadow = true;
        mainLamp.shadow.mapSize.set(1024, 1024);
        scene.add(mainLamp);

        const rimLight = new THREE.DirectionalLight(0x4dd0e1, 1.1);
        rimLight.position.set(-4, 3, -3);
        scene.add(rimLight);

        // Mặt bàn bếp gỗ sang trọng
        const table = new THREE.Mesh(
            new THREE.BoxGeometry(14, 0.5, 9),
            new THREE.MeshStandardMaterial({ color: 0x2e1a12, roughness: 0.75, metalness: 0.05 })
        );
        table.position.y = -0.25;
        table.receiveShadow = true;
        scene.add(table);

        // Thớt gỗ nguyên khối có rãnh thoát nước & tay cầm
        const boardGroup = new THREE.Group();
        const boardMain = new THREE.Mesh(
            new THREE.CylinderGeometry(2.45, 2.5, 0.24, 48),
            new THREE.MeshStandardMaterial({ color: 0xd49b54, roughness: 0.55 })
        );
        boardMain.receiveShadow = true;
        boardMain.castShadow = true;

        const boardRim = new THREE.Mesh(
            new THREE.TorusGeometry(2.2, 0.035, 12, 48),
            new THREE.MeshStandardMaterial({ color: 0x9c6b30, roughness: 0.7 })
        );
        boardRim.rotation.x = Math.PI / 2;
        boardRim.position.y = 0.12;
        boardGroup.add(boardMain, boardRim);
        scene.add(boardGroup);

        // Dữ liệu cá đang chọn
        const fishData = (state.inventory && state.inventory.length > 0)
            ? state.inventory[0]
            : { name: "Cá Đại Dương", color: "#ff5722", weight: 5.0, isBoss: false };

        // --- DỰNG CON CÁ 3D SIÊU CHI TIẾT ---
        const fishGroup = new THREE.Group();
        fishGroup.position.set(-0.15, 0.48, 0.1);
        scene.add(fishGroup);

        const fishColor = new THREE.Color(fishData.color || "#ff5722");
        const bellyColor = fishColor.clone().lerp(new THREE.Color(0xffffff), 0.65);

        // Thân cá tạo khối thuôn mượt bằng LatheGeometry
        const profile = [];
        for (let i = 0; i <= 20; i++) {
            const t = i / 20;
            const r = Math.sin(Math.pow(t, 0.75) * Math.PI) * 0.68;
            profile.push(new THREE.Vector2(Math.max(0.01, r), (t - 0.5) * 3.1));
        }
        const bodyGeo = new THREE.LatheGeometry(profile, 32);
        bodyGeo.rotateZ(-Math.PI / 2);
        bodyGeo.scale(1, 0.48, 0.92);

        const bodyMat = new THREE.MeshPhysicalMaterial({
            color: fishColor,
            roughness: 0.25,
            metalness: 0.15,
            clearcoat: 0.85,
            clearcoatRoughness: 0.15
        });
        const fishBody = new THREE.Mesh(bodyGeo, bodyMat);
        fishBody.castShadow = true;
        fishBody.receiveShadow = true;
        fishGroup.add(fishBody);

        // Bụng cá sáng màu
        const bellyGeo = bodyGeo.clone();
        bellyGeo.scale(0.96, 0.95, 0.96);
        const bellyMesh = new THREE.Mesh(
            bellyGeo,
            new THREE.MeshPhysicalMaterial({ color: bellyColor, roughness: 0.3, clearcoat: 0.7 })
        );
        bellyMesh.position.set(0, -0.02, 0.12);
        fishGroup.add(bellyMesh);

        // Đuôi cá chẻ đôi mềm mại
        const tailShape = new THREE.Shape();
        tailShape.moveTo(0, 0);
        tailShape.quadraticCurveTo(-0.5, 0.55, -0.95, 0.65);
        tailShape.quadraticCurveTo(-0.65, 0.1, -0.6, 0);
        tailShape.quadraticCurveTo(-0.65, -0.1, -0.95, -0.65);
        tailShape.quadraticCurveTo(-0.5, -0.55, 0, 0);

        const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 });
        tailGeo.rotateX(Math.PI / 2);
        const finMat = new THREE.MeshStandardMaterial({
            color: fishColor.clone().multiplyScalar(0.85),
            roughness: 0.35,
            transparent: true,
            opacity: 0.9
        });
        const tailMesh = new THREE.Mesh(tailGeo, finMat);
        tailMesh.position.set(-1.42, 0.02, 0);
        fishGroup.add(tailMesh);

        // Vây lưng & vây ngực
        const dorsalShape = new THREE.Shape();
        dorsalShape.moveTo(-0.5, 0);
        dorsalShape.quadraticCurveTo(0, 0.55, 0.5, 0);
        const dorsalGeo = new THREE.ExtrudeGeometry(dorsalShape, { depth: 0.03, bevelEnabled: false });
        dorsalGeo.rotateX(Math.PI / 2);
        const dorsalFin = new THREE.Mesh(dorsalGeo, finMat);
        dorsalFin.position.set(-0.1, 0.03, -0.55);
        fishGroup.add(dorsalFin);

        const pecFin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 4), finMat);
        pecFin.rotation.set(0, 0.4, Math.PI / 2.4);
        pecFin.scale.set(0.2, 1, 1);
        pecFin.position.set(0.55, 0.25, 0.25);
        fishGroup.add(pecFin);

        // Nắp mang & Mắt cá sống động
        const gill = new THREE.Mesh(
            new THREE.TorusGeometry(0.42, 0.025, 8, 24, Math.PI * 0.75),
            new THREE.MeshStandardMaterial({ color: 0x3e0000, roughness: 0.5 })
        );
        gill.rotation.set(Math.PI / 2, 0, -Math.PI * 0.38);
        gill.position.set(0.75, 0.22, 0);
        fishGroup.add(gill);

        const eyeGroup = new THREE.Group();
        const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), new THREE.MeshStandardMaterial({ color: 0xfffde7, roughness: 0.1 }));
        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.2 }));
        iris.position.y = 0.06;
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), new THREE.MeshBasicMaterial({ color: 0x050505 }));
        pupil.position.y = 0.095;
        eyeGroup.add(eyeBall, iris, pupil);
        eyeGroup.position.set(1.08, 0.23, -0.22);
        fishGroup.add(eyeGroup);

        // --- HỆ THỐNG VẢY CÁ XẾP LỚP + VẬT LÝ BAY ---
        const scales = [];
        const flyingScales = [];
        const scaleGeo = new THREE.CircleGeometry(0.11, 12);
        scaleGeo.rotateX(-Math.PI / 2);
        const scaleMat = new THREE.MeshPhysicalMaterial({
            color: 0xe0f7fa,
            metalness: 0.85,
            roughness: 0.15,
            clearcoat: 1.0,
            side: THREE.DoubleSide
        });

        for (let r = -3; r <= 3; r++) {
            for (let c = -6; c <= 4; c++) {
                const x = c * 0.17 + (r % 2) * 0.08;
                const z = r * 0.14;
                const normX = x / 1.35;
                const normZ = z / 0.58;
                if (normX * normX + normZ * normZ < 0.82) {
                    const y = Math.sqrt(Math.max(0.01, 1 - normX * normX - normZ * normZ)) * 0.32 + 0.015;
                    const s = new THREE.Mesh(scaleGeo, scaleMat);
                    s.position.set(x, y, z);
                    s.rotation.z = -0.25;
                    fishGroup.add(s);
                    scales.push(s);
                }
            }
        }

        // --- BÀN TAY NGƯỜI 3D CẦM DAO THEO TỪNG CẤP ĐỘ ---
        const handAndKnife = new THREE.Group();
        scene.add(handAndKnife);

        // 1. Tạo bàn tay người chi tiết (cổ tay áo + mu bàn tay + 5 ngón tay)
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.55 });
        const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });

        const handGroup = new THREE.Group();
        // Cánh tay & cổ tay áo
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.4, 16), sleeveMat);
        arm.rotation.z = -Math.PI / 2;
        arm.position.set(1.25, 0.12, 0);
        arm.castShadow = true;

        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0xeeeeee }));
        cuff.rotation.z = -Math.PI / 2;
        cuff.position.set(0.55, 0.12, 0);

        // Mu bàn tay
        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.46), skinMat);
        palm.position.set(0.22, 0.12, 0);
        palm.castShadow = true;

        // 4 ngón tay nắm cán dao
        for (let f = 0; f < 4; f++) {
            const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.24, 4, 10), skinMat);
            finger.rotation.x = Math.PI / 2.2;
            finger.position.set(0.02 + f * 0.12, 0.02, 0.14);
            finger.castShadow = true;
            handGroup.add(finger);
        }
        // Ngón cái tì lên sống dao
        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.26, 4, 10), skinMat);
        thumb.rotation.set(0.3, 0.2, Math.PI / 2.3);
        thumb.position.set(-0.02, 0.2, -0.16);
        handGroup.add(arm, cuff, palm, thumb);
        handAndKnife.add(handGroup);

        // 2. Tạo 4 mẫu dao khác nhau hoàn toàn theo state.knifeLevel
        const lv = state.knifeLevel || 1;
        const knifeGroup = new THREE.Group();

        // Cán dao
        const handleColors = [0x5d4037, 0x263238, 0x0d47a1, 0x8e0000];
        const handleMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.1, 0.72, 16),
            new THREE.MeshStandardMaterial({ color: handleColors[lv - 1] || 0x5d4037, roughness: 0.5 })
        );
        handleMesh.rotation.z = Math.PI / 2;
        handleMesh.position.set(0.22, 0.06, 0);
        knifeGroup.add(handleMesh);

        // Chắn tay (Guard) cho dao cấp cao
        if (lv >= 2) {
            const guardMat = new THREE.MeshStandardMaterial({
                color: lv === 4 ? 0xffd700 : (lv === 3 ? 0x00e5ff : 0xb0bec5),
                metalness: 0.9,
                roughness: 0.2
            });
            const guard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.36), guardMat);
            guard.position.set(-0.15, 0.06, 0);
            knifeGroup.add(guard);
        }

        // Lưỡi dao thiết kế riêng theo từng level
        const bladeShape = new THREE.Shape();
        if (lv === 1) {
            // Lv1: Dao gỉ sét lưỡi thẳng nhỏ
            bladeShape.moveTo(0, -0.1);
            bladeShape.lineTo(-1.15, -0.08);
            bladeShape.quadraticCurveTo(-1.35, 0, -1.25, 0.1);
            bladeShape.lineTo(0, 0.1);
        } else if (lv === 2) {
            // Lv2: Dao bếp thép không gỉ bản rộng sắc bén
            bladeShape.moveTo(0, -0.14);
            bladeShape.lineTo(-1.45, -0.12);
            bladeShape.quadraticCurveTo(-1.68, 0.02, -1.5, 0.14);
            bladeShape.lineTo(0, 0.14);
        } else if (lv === 3) {
            // Lv3: Dao săn cá mập cong + răng cưa trên sống lưỡi
            bladeShape.moveTo(0, -0.13);
            bladeShape.quadraticCurveTo(-0.9, -0.22, -1.75, 0.05);
            bladeShape.lineTo(-1.55, 0.16);
            bladeShape.lineTo(-1.35, 0.11);
            bladeShape.lineTo(-1.15, 0.16);
            bladeShape.lineTo(-0.95, 0.11);
            bladeShape.lineTo(0, 0.13);
        } else {
            // Lv4: Đoản đao Titan Huyền Thoại dài, sắc lẹm, phát sáng vàng kim
            bladeShape.moveTo(0, -0.15);
            bladeShape.lineTo(-1.85, -0.12);
            bladeShape.lineTo(-2.1, 0.04);
            bladeShape.lineTo(-1.75, 0.16);
            bladeShape.lineTo(0, 0.15);
        }

        const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
            depth: 0.025,
            bevelEnabled: true,
            bevelThickness: 0.008,
            bevelSize: 0.01,
            bevelSegments: 2
        });
        bladeGeo.rotateX(Math.PI / 2);

        const bladeMaterials = [
            new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.85, metalness: 0.3 }), // Lv1 Gỉ sét
            new THREE.MeshPhysicalMaterial({ color: 0xeceff1, roughness: 0.12, metalness: 0.95, clearcoat: 0.6 }), // Lv2 Thép sáng
            new THREE.MeshPhysicalMaterial({ color: 0x00e5ff, emissive: 0x006064, emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.9 }), // Lv3 Cá mập neon
            new THREE.MeshPhysicalMaterial({ color: 0xffd700, emissive: 0xff8f00, emissiveIntensity: 0.6, roughness: 0.08, metalness: 1.0, clearcoat: 1.0 }) // Lv4 Titan vàng
        ];

        const bladeMesh = new THREE.Mesh(bladeGeo, bladeMaterials[lv - 1] || bladeMaterials[0]);
        bladeMesh.position.set(-0.15, 0.07, 0);
        bladeMesh.castShadow = true;
        knifeGroup.add(bladeMesh);

        // Hào quang cho dao cấp 3 & 4
        if (lv >= 3) {
            const auraLight = new THREE.PointLight(lv === 4 ? 0xffd700 : 0x00e5ff, 1.6, 3.5);
            auraLight.position.set(-1.1, 0.2, 0);
            knifeGroup.add(auraLight);
        }

        handAndKnife.add(knifeGroup);
        handAndKnife.position.set(0.6, 0.95, 0.6);
        handAndKnife.rotation.set(0.18, -0.35, 0.22);

        // Điều khiển tay cầm dao theo chuột & văng vảy cá
        let targetX = 0.6, targetZ = 0.6, prevX = 0.6;
        canvas.addEventListener('pointermove', (e) => {
            const rect = canvas.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
            targetX = nx * 2.0 + 0.5;
            targetZ = ny * 1.3;

            const bladeTipX = targetX - 0.85;
            const bladeTipZ = targetZ + 0.2;

            scales.forEach(s => {
                if (s.visible) {
                    const worldPos = new THREE.Vector3();
                    s.getWorldPosition(worldPos);
                    if (Math.hypot(worldPos.x - bladeTipX, worldPos.z - bladeTipZ) < 0.38) {
                        s.visible = false;
                        // Tạo mảnh vảy văng ra ngoài
                        const fly = new THREE.Mesh(scaleGeo, scaleMat);
                        fly.position.copy(worldPos);
                        fly.userData = {
                            vx: (Math.random() - 0.5) * 0.08,
                            vy: 0.07 + Math.random() * 0.06,
                            vz: (Math.random() - 0.5) * 0.08,
                            rx: Math.random() * 0.2,
                            rz: Math.random() * 0.2
                        };
                        scene.add(fly);
                        flyingScales.push(fly);
                    }
                }
            });
        });

        function animateKitchen(t) {
            requestAnimationFrame(animateKitchen);

            const vx = targetX - handAndKnife.position.x;
            handAndKnife.position.x += vx * 0.22;
            handAndKnife.position.z += (targetZ - handAndKnife.position.z) * 0.22;
            handAndKnife.position.y = 0.85 + Math.abs(Math.sin(t * 0.015)) * 0.04;
            handAndKnife.rotation.z = 0.22 - vx * 0.15;

            // Vật lý vảy cá bay & rơi xuống bàn
            for (let i = flyingScales.length - 1; i >= 0; i--) {
                const f = flyingScales[i];
                f.position.x += f.userData.vx;
                f.position.y += f.userData.vy;
                f.position.z += f.userData.vz;
                f.userData.vy -= 0.0045; // Trọng lực
                f.rotation.x += f.userData.rx;
                f.rotation.z += f.userData.rz;
                if (f.position.y < -0.5) {
                    scene.remove(f);
                    flyingScales.splice(i, 1);
                }
            }

            tailMesh.rotation.y = Math.sin(t * 0.0035) * 0.1;
            renderer.render(scene, camera);
        }
        animateKitchen(0);
        return;
    }

    // =========================================================
    // PHẦN B: ĐẠI DƯƠNG & BOONG TÀU 3D (NƯỚC SÓNG ĐỘNG, MÂY, 4 CẤP THUYỀN)
    // =========================================================
    const zoneData = (typeof ZONES !== 'undefined' && ZONES[state.zone])
        ? ZONES[state.zone]
        : { waterColor: "#0288d1", fogColor: "#81d4fa" };

    scene.background = new THREE.Color(zoneData.fogColor);
    scene.fog = new THREE.FogExp2(zoneData.fogColor, 0.016);
    camera.position.set(7.5, 5.5, 10.5);

    // Ánh sáng mặt trời rực rỡ + phản quang bầu trời
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x0d3b4c, 1.35);
    scene.add(hemiLight);

    const sun = new THREE.DirectionalLight(0xfff3e0, 2.4);
    sun.position.set(16, 24, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    // Đĩa mặt trời phát sáng trên chân trời
    const sunDisc = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xfff9c4, fog: false })
    );
    sunDisc.position.set(45, 32, -65);
    scene.add(sunDisc);

    // Những đám mây 3D bồng bềnh
    const clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    for (let c = 0; c < 10; c++) {
        const cg = new THREE.Group();
        for (let b = 0; b < 4; b++) {
            const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + Math.random() * 1.1, 1), cloudMat);
            puff.position.set((b - 1.5) * 1.5, Math.random() * 0.5, (Math.random() - 0.5) * 1.2);
            puff.scale.set(1.3, 0.7, 1);
            cg.add(puff);
        }
        cg.position.set((Math.random() - 0.5) * 90, 16 + Math.random() * 8, -25 - Math.random() * 45);
        scene.add(cg);
        clouds.push(cg);
    }

    // Mặt biển sóng 3D bóng bẩy
    const waterGeo = new THREE.PlaneGeometry(150, 150, 56, 56);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
        color: zoneData.waterColor,
        roughness: 0.15,
        metalness: 0.3,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
        transparent: true,
        opacity: 0.93,
        flatShading: true
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.y = -0.6;
    water.receiveShadow = true;
    scene.add(water);
    const waterPos = waterGeo.attributes.position;

    // --- DỰNG THUYỀN THEO CẤP ĐỘ (boatLevel 1 -> 4) ---
    const boatLv = state.boatLevel || 1;
    const boatGroup = new THREE.Group();
    scene.add(boatGroup);

    const hullColors = [0x6d4c41, 0x455a64, 0x1565c0, 0x1c1c1c];
    const deckColors = [0xa16e47, 0x78909c, 0xb0bec5, 0x37474f];
    const cabinColors = [0xf5ebd6, 0xeceff1, 0xffffff, 0xb71c1c];

    const hullMat = new THREE.MeshStandardMaterial({ color: hullColors[boatLv - 1], roughness: boatLv === 1 ? 0.8 : 0.35, metalness: boatLv > 1 ? 0.6 : 0.1 });
    const deckMat = new THREE.MeshStandardMaterial({ color: deckColors[boatLv - 1], roughness: 0.65 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: cabinColors[boatLv - 1], roughness: 0.45 });

    const boatScale = 1 + (boatLv - 1) * 0.12;

    // Thân tàu vát mũi nhọn đẹp mắt
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.7, 1.0, 6), hullMat);
    hull.scale.set(1.55 * boatScale, 1, 0.88 * boatScale);
    hull.position.y = -0.15;
    hull.castShadow = true;
    boatGroup.add(hull);

    // Mũi tàu nhọn rẽ sóng
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.75 * boatScale, 2.2 * boatScale, 4), hullMat);
    bow.rotation.set(0, Math.PI / 4, -Math.PI / 2);
    bow.scale.set(0.45, 1, 1.15);
    bow.position.set(4.1 * boatScale, 0.05, 0);
    boatGroup.add(bow);

    // Sàn boong tàu
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2 * boatScale, 0.32, 4.2 * boatScale), deckMat);
    deck.position.y = 0.38;
    deck.receiveShadow = true;
    deck.castShadow = true;
    boatGroup.add(deck);

    // Cabin điều khiển + Cửa kính phản quang
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.55, 2.3), cabinMat);
    cabin.position.set(-1.1 * boatScale, 1.25, 0);
    cabin.castShadow = true;
    boatGroup.add(cabin);

    const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.65, 1.8),
        new THREE.MeshPhysicalMaterial({ color: 0x00bcd4, roughness: 0.05, metalness: 0.9, clearcoat: 1 })
    );
    glass.position.set(0.06 - (1.1 * (boatScale - 1)), 1.45, 0);
    boatGroup.add(glass);

    const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.9, 0.8, 4),
        new THREE.MeshStandardMaterial({ color: boatLv === 4 ? 0xffd700 : 0x0d5c75, roughness: 0.4 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-1.1 * boatScale, 2.4, 0);
    boatGroup.add(roof);

    // Phao cứu sinh đỏ trắng treo mạn cabin
    const lifebuoy = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.09, 10, 24),
        new THREE.MeshStandardMaterial({ color: 0xff3d00, roughness: 0.4 })
    );
    lifebuoy.position.set(-1.1 * boatScale, 1.2, 1.18);
    boatGroup.add(lifebuoy);

    // Cột buồm / Cột radar & Đèn pha mũi tàu
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.8, 10), hullMat);
    mast.position.set(-1.1 * boatScale, 2.6, 0);
    boatGroup.add(mast);

    const lampOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 12),
        new THREE.MeshBasicMaterial({ color: boatLv === 4 ? 0xff1744 : 0xffe082 })
    );
    lampOrb.position.set(3.5 * boatScale, 1.4, 0);
    const boatLight = new THREE.PointLight(boatLv === 4 ? 0xff5252 : 0xffca28, 1.8, 8);
    boatLight.position.copy(lampOrb.position);
    boatGroup.add(lampOrb, boatLight);

    // Lan can xung quanh boong
    for (let i = 0; i < 4; i++) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8), hullMat);
        post.position.set(3.2 * boatScale, 0.9, (-1.4 + i * 0.93) * boatScale);
        boatGroup.add(post);
    }

    // --- NHÂN VẬT NGƯ DÂN & CẦN CÂU 3D ---
    const player = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.65, 8, 14), new THREE.MeshStandardMaterial({ color: 0xff7043, roughness: 0.6 }));
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffcc80 }));
    head.position.y = 0.68;
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 0.15, 18), new THREE.MeshStandardMaterial({ color: 0xffd54f }));
    hat.position.y = 0.88;

    // Cần câu cầm trên tay nhân vật
    const rodColor = [0x8d6e63, 0x90a4ae, 0x00e5ff, 0xffd700][(state.rodLevel || 1) - 1];
    const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.045, 2.6, 8),
        new THREE.MeshStandardMaterial({ color: rodColor, metalness: 0.7, roughness: 0.2 })
    );
    rod.position.set(0.35, 0.85, 0.85);
    rod.rotation.x = Math.PI / 3.5;

    player.add(torso, head, hat, rod);
    player.position.set(1.2, 0.95, 0.5);
    boatGroup.add(player);

    // --- ĐÀN CÁ BƠI LƯỢN & HẢI ÂU TRÊN TRỜI ---
    const fishes = [];
    const fishPalette = [0xffca28, 0xff7043, 0x29b6f6, 0x66bb6a, 0xec407a];
    for (let i = 0; i < 14; i++) {
        const fg = new THREE.Group();
        const mat = new THREE.MeshPhysicalMaterial({ color: fishPalette[i % fishPalette.length], roughness: 0.2, clearcoat: 0.8 });
        const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), mat);
        fBody.scale.set(1.8, 0.48, 0.55);
        const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), mat);
        fTail.rotation.z = Math.PI / 2;
        fTail.position.x = -0.38;
        fg.add(fBody, fTail);

        const angle = (i / 14) * Math.PI * 2;
        const radius = 5.5 + (i % 4) * 2.8;
        fg.position.set(Math.cos(angle) * radius, -0.45, Math.sin(angle) * radius);
        scene.add(fg);
        fishes.push({ mesh: fg, tail: fTail, angle, radius, speed: 0.0045 + (i % 3) * 0.002 });
    }

    // Hải âu bay vòng trên cao
    const gulls = [];
    for (let g = 0; g < 4; g++) {
        const gull = new THREE.Group();
        const wingGeo = new THREE.BoxGeometry(0.6, 0.03, 0.18);
        const wingMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const leftW = new THREE.Mesh(wingGeo, wingMat);
        leftW.position.x = -0.3;
        const rightW = new THREE.Mesh(wingGeo, wingMat);
        rightW.position.x = 0.3;
        gull.add(leftW, rightW);
        scene.add(gull);
        gulls.push({ mesh: gull, leftW, rightW, angle: g * 1.5, radius: 12 + g * 3, height: 8 + g * 1.2 });
    }

    // Điều khiển WASD & Xoay camera mượt
    const keys = {};
    window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
    window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

    let drag = false, lastX = 0, camAngle = 0.65;
    canvas.addEventListener('pointerdown', e => { drag = true; lastX = e.clientX; });
    window.addEventListener('pointerup', () => drag = false);
    window.addEventListener('pointermove', e => {
        if (drag) {
            camAngle -= (e.clientX - lastX) * 0.008;
            lastX = e.clientX;
        }
    });

    function animate(t) {
        requestAnimationFrame(animate);
        const time = t * 0.001;

        const speed = 0.09;
        let moved = false;
        if (keys.w || keys.arrowup) { player.position.z -= speed; player.rotation.y = Math.PI; moved = true; }
        if (keys.s || keys.arrowdown) { player.position.z += speed; player.rotation.y = 0; moved = true; }
        if (keys.a || keys.arrowleft) { player.position.x -= speed; player.rotation.y = -Math.PI / 2; moved = true; }
        if (keys.d || keys.arrowright) { player.position.x += speed; player.rotation.y = Math.PI / 2; moved = true; }

        const maxX = 2.8 * boatScale;
        const maxZ = 1.6 * boatScale;
        player.position.x = Math.max(-maxX, Math.min(maxX, player.position.x));
        player.position.z = Math.max(-maxZ, Math.min(maxZ, player.position.z));
        if (moved) player.position.y = 0.95 + Math.abs(Math.sin(t * 0.016)) * 0.08;

        // Sóng biển đa tầng chuyển động
        for (let i = 0; i < waterPos.count; i++) {
            const x = waterPos.getX(i);
            const z = waterPos.getZ(i);
            const y = Math.sin(x * 0.3 + time * 1.9) * 0.14 + Math.cos(z * 0.35 + time * 1.5) * 0.14;
            waterPos.setY(i, y);
        }
        waterPos.needsUpdate = true;

        // Thuyền nhấp nhô tự nhiên
        boatGroup.position.y = Math.sin(time * 1.9) * 0.07;
        boatGroup.rotation.z = Math.cos(time * 1.5) * 0.028;
        boatGroup.rotation.x = Math.sin(time * 1.3) * 0.022;

        // Đàn cá bơi & uốn đuôi
        fishes.forEach((f, idx) => {
            f.angle += f.speed;
            f.mesh.position.x = Math.cos(f.angle) * f.radius;
            f.mesh.position.z = Math.sin(f.angle) * f.radius;
            f.mesh.rotation.y = -f.angle - Math.PI / 2;
            f.tail.rotation.y = Math.sin(t * 0.016 + idx) * 0.45;
        });

        // Hải âu vỗ cánh & mây trôi
        gulls.forEach((g, idx) => {
            g.angle += 0.006;
            g.mesh.position.set(Math.cos(g.angle) * g.radius, g.height + Math.sin(time * 2 + idx) * 0.4, Math.sin(g.angle) * g.radius);
            g.mesh.rotation.y = -g.angle;
            const flap = Math.sin(time * 7 + idx) * 0.45;
            g.leftW.rotation.z = flap;
            g.rightW.rotation.z = -flap;
        });

        clouds.forEach(c => {
            c.position.x += 0.015;
            if (c.position.x > 55) c.position.x = -55;
        });

        camera.position.x = Math.sin(camAngle) * (11.5 * boatScale);
        camera.position.z = Math.cos(camAngle) * (11.5 * boatScale);
        camera.position.y = 5.6 * boatScale;
        camera.lookAt(0, 0.9, 0);

        renderer.render(scene, camera);
    }
    animate(0);
})();
