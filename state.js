// state.js - Quản lý toàn bộ dữ liệu game 3D Fishing Adventure
const DEFAULT_STATE = {
    money: 150,
    zone: 1, // Vùng 1 đến Vùng 7
    boatLevel: 1, // Cấp độ thuyền (quyết định vùng nước tối đa có thể tới)
    engineLevel: 1, // Động cơ (tăng tốc độ di chuyển trên biển)
    rodLevel: 1, // Cần câu (giúp giữ cá lớn dễ hơn trong minigame)
    knifeLevel: 1, // Cấp độ dao (cạo vảy cá cứng không bị xước)
    hasAlgaePlow: false, // Máy cày tảo để đi qua Vùng 5
    hasFishingNet: false, // Lưới đánh cá phụ trợ
    inventory: [], // Danh sách cá trong khoang: { id, name, zone, weight, basePrice, scaleHardness, descaled, scratched, color, isBoss }
    bossCaught: false
};

// Danh sách nâng cấp Dao (hiển thị hình dáng và màu sắc khác nhau khi cầm cạo vảy)
const KNIVES = [
    { level: 1, name: "Dao Gỉ Sét", maxHardness: 1, price: 0, bladeColor: "#8b5a2b", handleColor: "#4a3520" },
    { level: 2, name: "Dao Thép Thường", maxHardness: 3, price: 250, bladeColor: "#cfd8dc", handleColor: "#263238" },
    { level: 3, name: "Dao Săn Cá Mập", maxHardness: 5, price: 800, bladeColor: "#00e5ff", handleColor: "#1a237e" },
    { level: 4, name: "Dao Titan Huyền Thoại", maxHardness: 7, price: 2200, bladeColor: "#ffd700", handleColor: "#b71c1c" }
];

// Danh sách nâng cấp Thuyền
const BOATS = [
    { level: 1, name: "Thuyền Gỗ Nhỏ", maxZone: 2, price: 0 },
    { level: 2, name: "Thuyền Máy Vỏ Sắt", maxZone: 4, price: 400 },
    { level: 3, name: "Tàu Đánh Cá Viễn Dương", maxZone: 6, price: 1500 },
    { level: 4, name: "Chiến Hạm Săn Thủy Quái", maxZone: 7, price: 3500 }
];

// Dữ liệu các vùng nước từ 1 đến 7
const ZONES = {
    1: { name: "Vùng 1: Vịnh Cạn", waterColor: "#1ca3ec", fogColor: "#87ceeb", fish: [
        { name: "Cá Bống Biển", price: 35, hardness: 1, minW: 0.5, maxW: 1.5, color: "#a1887f", isBig: false },
        { name: "Cá Trích Bạc", price: 50, hardness: 1, minW: 1.0, maxW: 2.5, color: "#90a4ae", isBig: false }
    ]},
    2: { name: "Vùng 2: Rạn San Hô", waterColor: "#00838f", fogColor: "#4dd0e1", fish: [
        { name: "Cá Hề San Hô", price: 80, hardness: 1, minW: 1.2, maxW: 3.0, color: "#ff7043", isBig: false },
        { name: "Cá Mú Đỏ", price: 130, hardness: 2, minW: 3.0, maxW: 7.0, color: "#e53935", isBig: true }
    ]},
    3: { name: "Vùng 3: Biển Xanh Sâu", waterColor: "#0277bd", fogColor: "#4fc3f7", fish: [
        { name: "Cá Thu Đại Dương", price: 200, hardness: 2, minW: 5.0, maxW: 12.0, color: "#29b6f6", isBig: true },
        { name: "Cá Ngừ Vây Xanh", price: 320, hardness: 3, minW: 15.0, maxW: 35.0, color: "#1565c0", isBig: true }
    ]},
    4: { name: "Vùng 4: Dòng Hải Lưu", waterColor: "#01579b", fogColor: "#29b6f6", fish: [
        { name: "Cá Kiếm Bạc", price: 480, hardness: 3, minW: 20.0, maxW: 45.0, color: "#b0bec5", isBig: true },
        { name: "Cá Nhám Búa", price: 650, hardness: 4, minW: 40.0, maxW: 80.0, color: "#546e7a", isBig: true }
    ]},
    5: { name: "Vùng 5: Rừng Tảo Biển Dày Đặc", waterColor: "#1b5e20", fogColor: "#66bb6a", fish: [
        { name: "Cá Rồng Tảo Lục", price: 900, hardness: 4, minW: 30.0, maxW: 65.0, color: "#43a047", isBig: true },
        { name: "Cá Voi Sát Thủ Mini", price: 1300, hardness: 5, minW: 80.0, maxW: 150.0, color: "#212121", isBig: true }
    ]},
    6: { name: "Vùng 6: Vực Thẳm Bóng Đêm", waterColor: "#1a237e", fogColor: "#3949ab", fish: [
        { name: "Cá Đèn Lồng Khổng Lồ", price: 1800, hardness: 5, minW: 60.0, maxW: 120.0, color: "#651fff", isBig: true },
        { name: "Cá Vây Tay Cổ Đại", price: 2400, hardness: 6, minW: 90.0, maxW: 180.0, color: "#00bfa5", isBig: true }
    ]},
    7: { name: "Vùng 7: Vùng Nước Tử Thần (BOSS)", waterColor: "#21092b", fogColor: "#4a148c", fish: [
        { name: "THỦY QUÁI LEVIATHAN VẢY KIM CƯƠNG", price: 10000, hardness: 7, minW: 500.0, maxW: 999.0, color: "#ff1744", isBig: true, isBoss: true }
    ]}
};

function getGameState() {
    const saved = localStorage.getItem("fishing3D_save_v2");
    if (!saved) {
        localStorage.setItem("fishing3D_save_v2", JSON.stringify(DEFAULT_STATE));
        return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
    return JSON.parse(saved);
}

function saveGameState(state) {
    localStorage.setItem("fishing3D_save_v2", JSON.stringify(state));
}

function resetGameState() {
    localStorage.setItem("fishing3D_save_v2", JSON.stringify(DEFAULT_STATE));
    location.reload();
}
// Nâng cấp Minigame Giằng Co Cá Lớn (Đấu trí + Đứt dây + Phản xạ)
function startAdvancedFishingMinigame(fish, rodLevel, onSuccess, onFail) {
    let progress = 30;      // Tiến độ kéo cá (0 -> 100%)
    let tension = 20;       // Độ căng dây (100% = đứt dây!)
    let greenPos = 45;      // Vị trí vùng xanh (0 -> 80%)
    let greenVel = 0.6 + fish.zone * 0.28; // Tốc độ cá chạy theo vùng biển
    let barPos = 50;        // Vị trí thanh vàng của người chơi
    let isPulling = false;
    let stunTimer = 0;      // Thời gian cá bị choáng sau QTE

    const greenWidth = Math.max(12, 32 - fish.zone * 3 + rodLevel * 2.5);

    const onDown = (e) => { if (e.code === 'Space') isPulling = true; };
    const onUp = (e) => { if (e.code === 'Space') isPulling = false; };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    const loop = setInterval(() => {
        // 1. Cá đổi hướng ngẫu nhiên để đánh lừa người chơi
        if (stunTimer <= 0 && Math.random() < 0.04 + fish.zone * 0.01) {
            greenVel = -greenVel * (0.8 + Math.random() * 0.5);
        }
        if (stunTimer > 0) stunTimer--;

        greenPos += stunTimer > 0 ? 0 : greenVel;
        if (greenPos <= 0 || greenPos >= 100 - greenWidth) greenVel *= -1;

        // 2. Điều khiển thanh kéo của người chơi
        barPos += isPulling ? (1.4 + rodLevel * 0.15) : -1.2;
        barPos = Math.max(0, Math.min(100, barPos));

        // 3. Kiểm tra nằm trong vùng xanh hay ngoài vùng xanh
        const inZone = barPos >= greenPos && barPos <= greenPos + greenWidth;
        if (inZone) {
            progress += 0.55 + rodLevel * 0.08;
            tension = Math.max(0, tension - 0.6); // Dây chùng bớt khi kéo chuẩn
        } else {
            progress -= 0.35 + fish.zone * 0.06;
            tension += isPulling ? 1.3 : 0.4;     // Kéo cố ngoài vùng xanh làm căng dây
        }

        // Cập nhật giao diện thanh trạng thái (nếu có ID tương ứng)
        const pEl = document.getElementById('catch-progress');
        const tEl = document.getElementById('line-tension');
        if (pEl) pEl.style.width = `${Math.min(100, Math.max(0, progress))}%`;
        if (tEl) tEl.style.width = `${Math.min(100, tension)}%`;

        // 4. Kết thúc minigame
        if (tension >= 100 || progress <= 0) {
            cleanup();
            onFail(tension >= 100 ? "💥 ĐỨT DÂY CÂU! Cá quá khỏe!" : "🐟 Cá đã vùng thoát mất!");
        } else if (progress >= 100) {
            cleanup();
            onSuccess(fish);
        }
    }, 20);

    function cleanup() {
        clearInterval(loop);
        window.removeEventListener('keydown', onDown);
        window.removeEventListener('keyup', onUp);
    }
}
