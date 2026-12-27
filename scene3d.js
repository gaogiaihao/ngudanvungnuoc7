(() => {
    const canvas = document.getElementById('world3d');
    if (!canvas || !window.THREE) return;

    // Hàm tự vẽ Texture vân gỗ, vảy cá, bọt sóng sắc nét không cần ảnh ngoài
    function makeTexture(type, c1, c2) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = c1; ctx.fillRect(0, 0, 256, 256);

        if (type === 'wood') {
            ctx.strokeStyle = c2; ctx.lineWidth = 3;
            for (let i = 0; i < 40; i++) {
                ctx.beginPath();
                let y = i * 6.5;
                ctx.moveTo(0, y);
                ctx.bezierCurveTo(85, y + Math.sin(i) * 8, 170, y - Math.cos(i) * 8, 256, y);
                ctx.stroke();
            }
        } else if (type === 'scales') {
            ctx.strokeStyle = c2; ctx.lineWidth = 2.5;
            for (let y = 0; y < 280; y += 24) {
                for (let x = 0; x < 280; x += 24) {
                    ctx.beginPath();
                    ctx.arc(x + (y % 48 === 0 ? 12 : 0), y, 14, 0, Math.PI);
                    ctx.stroke();
                }
            }
        } else if (type === 'water') {
            ctx.fillStyle = c2;
            for (let i = 0; i < 120; i++) {
                ctx.globalAlpha = 0.15;
                ctx.beginPath();
                ctx.arc(Math.random() * 256, Math.random() * 256, Math.random() * 18 + 4, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    const state = typeof getGameState === 'function' ? getGameState() : { zone: 1, knifeLevel: 1, boatLevel: 1, rodLevel: 1, inventory: [] };
    const isKitchen = document.title.includes('Nhà Bếp') || location.href.includes('kitchen');

    const scene = new THREE.Scene();
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
    function resize() {
        const w = canvas.clientWidth || window.innerWidth;
        const h = canvas.clientHeight || window.innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();

    // ==================== NHÀ BẾP 3D ====================
    if (isKitchen) {
        scene.background = new THREE.Color(0x1a110b);
        scene.fog = new THREE.FogExp2(0x1a110b, 0.04);
        camera.position.set(0.2, 4.1, 4.4);
        camera.lookAt(0, 0.3, 0);

        scene.add(new THREE.HemisphereLight(0xffe0b2, 0x261710, 1.0));
        const lamp = new THREE.SpotLight(0xffdca8, 3.5, 20, Math.PI / 3.5, 0.5);
        lamp.position.set(1.5, 5.5, 2.5);
        lamp.castShadow = true;
        scene.add(lamp);

        const woodTex = makeTexture('wood', '#c68b45', '#8d5524');
        const darkWoodTex = makeTexture('wood', '#3e2315', '#211109');

        const table = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 9), new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.8 }));
        table.position.y = -0.25; table.receiveShadow = true; scene.add(table);

        const board = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.5, 0.25, 48), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.5 }));
        board.receiveShadow = true; board.castShadow = true; scene.add(board);

        const fishData = (state.inventory && state.inventory.length > 0) ? state.inventory[0] : { color: "#ff5722" };
        const fishGroup = new THREE.Group();
        fishGroup.position.set(-0.15, 0.48, 0.1);
        scene.add(fishGroup);

        const profile = [];
        for (let i = 0; i <= 20; i++) {
            const t = i / 20;
            profile.push(new THREE.Vector2(Math.max(0.01, Math.sin(Math.pow(t, 0.75) * Math.PI) * 0.68), (t - 0.5) * 3.1));
        }
        const bodyGeo = new THREE.LatheGeometry(profile, 32);
        bodyGeo.rotateZ(-Math.PI / 2); bodyGeo.scale(1, 0.48, 0.92);

        const fishTex = makeTexture('scales', fishData.color || '#ff5722', 'rgba(255,255,255,0.45)');
        fishTex.repeat.set(3, 2);
        const fishBody = new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ map: fishTex, roughness: 0.2, metalness: 0.2, clearcoat: 0.9 }));
        fishBody.castShadow = true; fishGroup.add(fishBody);

        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.85, 4), new THREE.MeshStandardMaterial({ color: fishData.color || '#ff5722', roughness: 0.3 }));
        tail.rotation.z = Math.PI / 2; tail.scale.set(0.25, 1, 1); tail.position.set(-1.6, 0.02, 0);
        fishGroup.add(tail);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffd54f }));
        eye.position.set(1.08, 0.23, -0.22);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), new THREE.MeshBasicMaterial({ color: 0x000000 }));
        pupil.position.set(1.1, 0.29, -0.23);
        fishGroup.add(eye, pupil);

        // Vảy cá xếp lớp
        const scales = [];
        const scaleGeo = new THREE.CircleGeometry(0.11, 12); scaleGeo.rotateX(-Math.PI / 2);
        const scaleMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f7fa, metalness: 0.9, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide });
        for (let r = -3; r <= 3; r++) {
            for (let c = -6; c <= 4; c++) {
                const x = c * 0.17 + (r % 2) * 0.08, z = r * 0.14;
                if ((x / 1.35) ** 2 + (z / 0.58) ** 2 < 0.82) {
                    const y = Math.sqrt(Math.max(0.01, 1 - (x / 1.35) ** 2 - (z / 0.58) ** 2)) * 0.32 + 0.02;
                    const s = new THREE.Mesh(scaleGeo, scaleMat);
                    s.position.set(x, y, z); fishGroup.add(s); scales.push(s);
                }
            }
        }

        // Bàn tay 3D + Dao 4 cấp độ
        const handAndKnife = new THREE.Group(); scene.add(handAndKnife);
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.5 });
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.4, 16), new THREE.MeshStandardMaterial({ color: 0x1e3a5f }));
        arm.rotation.z = -Math.PI / 2; arm.position.set(1.25, 0.12, 0);
        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.46), skinMat);
        palm.position.set(0.22, 0.12, 0);
        handAndKnife.add(arm, palm);

        for (let f = 0; f < 4; f++) {
            const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.24, 4, 10), skinMat);
            finger.rotation.x = Math.PI / 2.2; finger.position.set(0.02 + f * 0.12, 0.02, 0.14);
            handAndKnife.add(finger);
        }

        const lv = state.knifeLevel || 1;
        const bladeColors = [0x8d5524, 0xeceff1, 0x00e5ff, 0xffd700];
        const blade = new THREE.Mesh(
            new THREE.BoxGeometry(1.4 + lv * 0.15, 0.03, 0.26 + lv * 0.02),
            new THREE.MeshPhysicalMaterial({ color: bladeColors[lv - 1], emissive: lv >= 3 ? bladeColors[lv - 1] : 0x000000, emissiveIntensity: 0.35, metalness: 0.9, roughness: 0.12 })
        );
        blade.position.set(-0.85, 0.06, 0); blade.castShadow = true;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.72, 16), new THREE.MeshStandardMaterial({ color: 0x3e2723 }));
        handle.rotation.z = Math.PI / 2; handle.position.set(0.22, 0.06, 0);
        handAndKnife.add(blade, handle);
        handAndKnife.position.set(0.6, 0.9, 0.6); handAndKnife.rotation.set(0.18, -0.35, 0.22);

        let tx = 0.6, tz = 0.6;
        canvas.addEventListener('pointermove', e => {
            const rect = canvas.getBoundingClientRect();
            tx = (((e.clientX - rect.left) / rect.width) * 2 - 1) * 2.0 + 0.5;
            tz = (((e.clientY - rect.top) / rect.height) * 2 - 1) * 1.3;
            scales.forEach(s => {
                if (s.visible) {
                    const wp = new THREE.Vector3(); s.getWorldPosition(wp);
                    if (Math.hypot(wp.x - (tx - 0.85), wp.z - (tz + 0.2)) < 0.38) s.visible = false;
                }
            });
        });

        function loopKitchen(t) {
            requestAnimationFrame(loopKitchen);
            handAndKnife.position.x += (tx - handAndKnife.position.x) * 0.22;
            handAndKnife.position.z += (tz - handAndKnife.position.z) * 0.22;
            handAndKnife.position.y = 0.85 + Math.abs(Math.sin(t * 0.015)) * 0.04;
            tail.rotation.y = Math.sin(t * 0.004) * 0.1;
            renderer.render(scene, camera);
        }
        loopKitchen(0);
        return;
    }

    // ==================== ĐẠI DƯƠNG & THUYỀN 3D ====================
    const zoneData = (typeof ZONES !== 'undefined' && ZONES[state.zone]) ? ZONES[state.zone] : { waterColor: "#0288d1", fogColor: "#81d4fa" };
    scene.background = new THREE.Color(zoneData.fogColor);
    scene.fog = new THREE.FogExp2(zoneData.fogColor, 0.015);
    camera.position.set(7.5, 5.5, 10.5);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x0d3b4c, 1.4));
    const sun = new THREE.DirectionalLight(0xfff3e0, 2.4);
    sun.position.set(16, 24, 14); sun.castShadow = true; scene.add(sun);

    const waterTex = makeTexture('water', zoneData.waterColor, '#ffffff');
    waterTex.repeat.set(18, 18);
    const waterGeo = new THREE.PlaneGeometry(150, 150, 56, 56);
    waterGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(waterGeo, new THREE.MeshPhysicalMaterial({ map: waterTex, roughness: 0.15, metalness: 0.25, clearcoat: 0.9, transparent: true, opacity: 0.94 }));
    water.position.y = -0.6; water.receiveShadow = true; scene.add(water);
    const waterPos = waterGeo.attributes.position;

    const boatLv = state.boatLevel || 1;
    const boatGroup = new THREE.Group(); scene.add(boatGroup);
    const deckTex = makeTexture('wood', ['#a16e47', '#78909c', '#b0bec5', '#37474f'][boatLv - 1], '#263238');
    deckTex.repeat.set(4, 2);

    const hullMat = new THREE.MeshStandardMaterial({ color: [0x6d4c41, 0x455a64, 0x1565c0, 0x181818][boatLv - 1], roughness: 0.4, metalness: boatLv > 1 ? 0.6 : 0.1 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.32, 4.2), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.6 }));
    deck.position.y = 0.38; deck.castShadow = true; deck.receiveShadow = true;

    const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.7, 1.0, 6), hullMat);
    hull.scale.set(1.55, 1, 0.88); hull.position.y = -0.15;

    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.2, 4), hullMat);
    bow.rotation.set(0, Math.PI / 4, -Math.PI / 2); bow.scale.set(0.45, 1, 1.15); bow.position.set(4.1, 0.05, 0);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.55, 2.3), new THREE.MeshStandardMaterial({ color: [0xf5ebd6, 0xeceff1, 0xffffff, 0xb71c1c][boatLv - 1] }));
    cabin.position.set(-1.1, 1.25, 0); cabin.castShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.8, 4), new THREE.MeshStandardMaterial({ color: boatLv === 4 ? 0xffd700 : 0x0d5c75 }));
    roof.rotation.y = Math.PI / 4; roof.position.set(-1.1, 2.4, 0);

    boatGroup.add(hull, bow, deck, cabin, roof);

    const player = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.65, 8, 14), new THREE.MeshStandardMaterial({ color: 0xff7043 }));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffcc80 }));
    head.position.y = 0.68;
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 0.15, 18), new THREE.MeshStandardMaterial({ color: 0xffd54f }));
    hat.position.y = 0.88;
    player.add(torso, head, hat);
    player.position.set(1.2, 0.95, 0.5);
    boatGroup.add(player);

    const fishes = [];
    for (let i = 0; i < 12; i++) {
        const fg = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: [0xffca28, 0xff7043, 0x29b6f6, 0x66bb6a][i % 4] });
        const fb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), mat); fb.scale.set(1.8, 0.48, 0.55);
        const ft = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), mat); ft.rotation.z = Math.PI / 2; ft.position.x = -0.38;
        fg.add(fb, ft); scene.add(fg);
        fishes.push({ mesh: fg, tail: ft, angle: i * 0.5, radius: 5.5 + (i % 4) * 2.5, speed: 0.005 });
    }

    const keys = {};
    window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
    window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
    let drag = false, lastX = 0, camAngle = 0.65;
    canvas.addEventListener('pointerdown', e => { drag = true; lastX = e.clientX; });
    window.addEventListener('pointerup', () => drag = false);
    window.addEventListener('pointermove', e => { if (drag) { camAngle -= (e.clientX - lastX) * 0.008; lastX = e.clientX; } });

    function loopOcean(t) {
        requestAnimationFrame(loopOcean);
        const time = t * 0.001;
        if (keys.w) player.position.z -= 0.09;
        if (keys.s) player.position.z += 0.09;
        if (keys.a) player.position.x -= 0.09;
        if (keys.d) player.position.x += 0.09;
        player.position.x = Math.max(-2.8, Math.min(2.8, player.position.x));
        player.position.z = Math.max(-1.6, Math.min(1.6, player.position.z));

        waterTex.offset.x = time * 0.04;
        for (let i = 0; i < waterPos.count; i++) {
            const x = waterPos.getX(i), z = waterPos.getZ(i);
            waterPos.setY(i, Math.sin(x * 0.3 + time * 1.9) * 0.14 + Math.cos(z * 0.35 + time * 1.5) * 0.14);
        }
        waterPos.needsUpdate = true;

        boatGroup.position.y = Math.sin(time * 1.9) * 0.07;
        boatGroup.rotation.z = Math.cos(time * 1.5) * 0.025;

        fishes.forEach((f, idx) => {
            f.angle += f.speed;
            f.mesh.position.set(Math.cos(f.angle) * f.radius, -0.45, Math.sin(f.angle) * f.radius);
            f.mesh.rotation.y = -f.angle - Math.PI / 2;
            f.tail.rotation.y = Math.sin(t * 0.016 + idx) * 0.45;
        });

        camera.position.set(Math.sin(camAngle) * 11, 5.5, Math.cos(camAngle) * 11);
        camera.lookAt(0, 0.8, 0);
        renderer.render(scene, camera);
    }
    loopOcean(0);
})();