const LIFF_ID = "2008940385-hkDtMTsg";
const GAS_URL = "https://script.google.com/macros/s/AKfycbyygVxywjy4MKAcxTmr7Idu_LPtK_AECsomy4CL_mSzom5XBZdmE8P-xDttAfAhcyxp/exec";
const STORAGE_KEY = "vmove_user_info_v1";

let profile = {};
let activities = [];
let allEntries = [];
let loadedBookings = [];

function loadSavedUserInfo() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.inputName) document.getElementById('inputName').value = saved.inputName;
    if (saved.phone) document.getElementById('phone').value = saved.phone;
  } catch (e) {}
}

function saveUserInfoLocally(inputName, phone) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ inputName, phone }));
  } catch (e) {}
}

function setLineStatusText(msg, isError = false) {
  const el = document.getElementById('lineNameDisplay');
  if (!el) return;
  el.style.color = isError ? "#dc2626" : "#d4af37";
  el.innerText = msg;
}

async function init() {
  loadSavedUserInfo();
  loadActivities();

  if (typeof liff === "undefined") {
    setLineStatusText("⚠️ ไม่พบ LIFF SDK (กรุณาเปิดผ่านแอป LINE)", true);
    return;
  }

  try {
    await liff.init({ liffId: LIFF_ID });

    if (!liff.isLoggedIn()) {
      liff.login({ redirectUri: window.location.href });
      return;
    }

    profile = await liff.getProfile();
    if (profile && profile.displayName) {
      setLineStatusText("สวัสดี " + profile.displayName, false);
    }

    // รองรับเปิดลิงก์ตรงเข้าหน้ายกเลิก (?mode=cancel)
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "cancel") {
      switchTab("cancel");
    }
  } catch (error) {
    console.error("LIFF init/getProfile error:", error);
    const errMsg = error && error.message ? error.message : String(error);
    setLineStatusText("⚠️ ดึงข้อมูล LINE ไม่ได้: " + errMsg, true);
  }
}

// สลับแท็บระหว่าง สำรองที่นั่ง และ ตรวจสอบ/ยกเลิก
function switchTab(tab) {
  const isBook = tab === "book";
  document.getElementById("tabBook").classList.toggle("active", isBook);
  document.getElementById("tabCancel").classList.toggle("active", !isBook);
  document.getElementById("bookSection").style.display = isBook ? "block" : "none";
  document.getElementById("cancelSection").style.display = isBook ? "none" : "block";

  if (!isBook) {
    loadMyBookings();
  }
}

async function loadActivities() {
  try {
    const res = await fetch(GAS_URL + "?mode=activity", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const rawJson = await res.json();
    const list = Array.isArray(rawJson) ? rawJson : (Array.isArray(rawJson.data) ? rawJson.data : []);

    if (list.length > 0) {
      activities = list.map(row => ({
        activity: String(row.activity || "").trim(),
        item: String(row.item || "").trim(),
        travelTime: String(row.travelTime || "13.30 น.").trim()
      })).filter(r => r.activity && r.item);
    } else {
      throw new Error("ไม่มีข้อมูลกิจกรรมในชีต");
    }

    renderActivityOptions();
  } catch (error) {
    console.error("Error loading activities:", error);
    activities = [
      { activity: "จุดประทีป", item: "9 ม.ค. คลองบางนางแท่น", travelTime: "13.30 น." },
      { activity: "ตักบาตรพระ", item: "10 ม.ค. ลานธรรม", travelTime: "06.30 น." }
    ];
    renderActivityOptions();
  }
}

function renderActivityOptions() {
  const sel = document.getElementById("activity");
  const actSet = [...new Set(activities.map(a => a.activity))];
  while (sel.options.length > 1) sel.remove(1);
  actSet.forEach(a => {
    const o = document.createElement("option");
    o.value = o.textContent = a;
    sel.appendChild(o);
  });
}

function updateItems() {
  const act = document.getElementById("activity").value;
  const itemSel = document.getElementById("item");
  while (itemSel.options.length > 1) itemSel.remove(1);
  if (!act) return;

  activities.filter(a => a.activity === act).forEach(a => {
    const o = document.createElement("option");
    o.value = a.item;
    o.textContent = a.item;
    itemSel.appendChild(o);
  });
}

function checkButtons() {
  const inputName = document.getElementById('inputName').value.trim();
  const phone = document.getElementById('phone').value;
  const activity = document.getElementById('activity').value;
  const item = document.getElementById('item').value;

  const hasValidPerson = inputName && phone.length === 10;
  const hasCurrentSelection = activity && item;

  document.getElementById("addItemBtn").disabled = !(hasValidPerson && hasCurrentSelection);
  document.getElementById("saveBtn").disabled = !(allEntries.length > 0 || (hasValidPerson && hasCurrentSelection));
}

function clearPersonInputs() {
  document.getElementById('inputName').value = '';
  document.getElementById('phone').value = '';
  document.getElementById('activity').selectedIndex = 0;
  document.getElementById('item').innerHTML = '<option value="">-- เลือกรายการ --</option>';
  document.getElementById('inputName').focus();
  checkButtons();
}

function addItemToList() {
  const inputName = document.getElementById('inputName').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const activity = document.getElementById('activity').value;
  const item = document.getElementById('item').value;
  if (!inputName || phone.length !== 10 || !activity || !item) return;

  const travelTime = activities.find(a => a.activity === activity && a.item === item)?.travelTime || "13.30 น.";

  const isDuplicate = allEntries.some(
    x => x.inputName === inputName && x.phone === phone && x.activity === activity && x.item === item
  );
  if (isDuplicate) {
    alert("รายชื่อและกิจกรรมนี้ถูกเพิ่มไว้แล้วครับ");
    return;
  }

  allEntries.push({ inputName, phone, activity, item, travelTime });
  saveUserInfoLocally(inputName, phone);

  document.getElementById('item').selectedIndex = 0;
  renderCart();
  checkButtons();
}

function removeEntry(index) {
  allEntries.splice(index, 1);
  renderCart();
  checkButtons();
}

function groupEntriesByPerson(entries) {
  const map = new Map();
  entries.forEach((entry, idx) => {
    const key = `${entry.inputName}__${entry.phone}`;
    if (!map.has(key)) {
      map.set(key, {
        inputName: entry.inputName,
        phone: entry.phone,
        items: []
      });
    }
    map.get(key).items.push({ ...entry, originalIndex: idx });
  });
  return Array.from(map.values());
}

function renderCart() {
  const cartBox = document.getElementById('cartBox');
  const cartList = document.getElementById('cartList');
  const cartCount = document.getElementById('cartCount');

  if (allEntries.length === 0) {
    cartBox.style.display = "none";
    return;
  }

  const grouped = groupEntriesByPerson(allEntries);
  cartBox.style.display = "block";
  cartCount.innerText = `${grouped.length} คน / ${allEntries.length} รายการ`;

  cartList.innerHTML = grouped.map((person, pIdx) => `
    <div class="person-group">
      <div class="person-group-title">
        👤 ${pIdx + 1}. ${person.inputName} (${person.phone})
      </div>
      ${person.items.map(it => `
        <div class="cart-subitem">
          <div>• 🎀 ${it.activity} — 🎁 ${it.item} (🚌 ${it.travelTime})</div>
          <button type="button" class="btn-remove" onclick="removeEntry(${it.originalIndex})">ลบ</button>
        </div>
      `).join("")}
    </div>
  `).join("");
}

function buildPersonMessage(person) {
  const totalItems = person.items.length;

  const activityMap = new Map();
  person.items.forEach(entry => {
    if (!activityMap.has(entry.activity)) {
      activityMap.set(entry.activity, {
        activity: entry.activity,
        travelTime: entry.travelTime,
        subItems: []
      });
    }
    activityMap.get(entry.activity).subItems.push(entry.item);
  });

  const activityGroups = Array.from(activityMap.values());
  const hasMultipleActivities = activityGroups.length > 1;

  const headerLines = [
    `✨รายละเอียดร่วมกิจกรรม${totalItems > 1 ? ` (${totalItems} รายการ)` : ""}`,
    `👤 ${person.inputName}`,
    `📱 ${person.phone}`,
    ""
  ];

  const activityLines = activityGroups.map((group, idx) => {
    const prefix = hasMultipleActivities ? `${idx + 1}. ` : "";
    const indent = hasMultipleActivities ? "   " : "";
    const subItemLines = group.subItems.map(sub => `${indent}🎁 ${sub}`);

    return [
      `${prefix}🎀 ${group.activity}`,
      ...subItemLines,
      `${indent}🚌 ออกเดินทางเวลา: ${group.travelTime}`
    ].join("
");
  });

  return [...headerLines, activityLines.join("
")].join("
");
}

async function submitAll() {
  const btn = document.getElementById('saveBtn');
  btn.disabled = true;
  btn.textContent = "⌛ กำลังบันทึกและส่งข้อความ...";

  const inputName = document.getElementById('inputName').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const curActivity = document.getElementById('activity').value;
  const curItem = document.getElementById('item').value;

  if (inputName && phone.length === 10 && curActivity && curItem) {
    const isDuplicate = allEntries.some(
      x => x.inputName === inputName && x.phone === phone && x.activity === curActivity && x.item === curItem
    );
    if (!isDuplicate) {
      const travelTime = activities.find(a => a.activity === curActivity && a.item === curItem)?.travelTime || "13.30 น.";
      allEntries.push({ inputName, phone, activity: curActivity, item: curItem, travelTime });
    }
  }

  const groupedPeople = groupEntriesByPerson(allEntries);
  const messagesPerPerson = groupedPeople.map(person => buildPersonMessage(person));

  try {
    for (const entry of allEntries) {
      const payload = {
        userId: profile.userId || "guest",
        displayName: profile.displayName || "guest",
        inputName: entry.inputName,
        phone: entry.phone,
        activity: entry.activity,
        item: entry.item,
        travelTime: entry.travelTime
      };

      await fetch(GAS_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload)
      });
    }

    // ส่งเข้า LINE ทีละ 1 รายชื่อ เพื่อให้ LINE OA ตอบกลับสลับทีละคน
    let statusMsg = `ส่งแยก ${messagesPerPerson.length} ข้อความ (ตามรายชื่อ) เข้าแชต LINE เรียบร้อยแล้ว`;

    if (typeof liff !== "undefined" && liff.isInClient()) {
      try {
        for (let i = 0; i < messagesPerPerson.length; i++) {
          await liff.sendMessages([
            {
              type: "text",
              text: messagesPerPerson[i]
            }
          ]);
          if (i < messagesPerPerson.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      } catch (err) {
        console.error(err);
        statusMsg = "บันทึกชีตแล้ว แต่ส่งข้อความเข้าแชตไม่สำเร็จ";
      }
    } else {
      statusMsg = "บันทึกชีตแล้ว (เปิดนอกแอป LINE จึงไม่ส่งเข้าแชต)";
    }

    document.getElementById('form').style.display = "none";
    document.getElementById('summary').style.display = "block";
    document.getElementById('lineSendStatus').innerText = statusMsg;
    document.getElementById('sumText').innerHTML = messagesPerPerson
      .map(msg => `<div class="summary-card">${msg}</div>`)
      .join("");

  } catch (error) {
    console.error(error);
    alert("เกิดข้อผิดพลาดในการเชื่อมต่อ");
  } finally {
    btn.disabled = false;
    btn.textContent = "🚀 บันทึกและส่งแยกตามรายชื่อเข้า LINE";
  }
}

function startNewSession() {
  allEntries = [];
  renderCart();
  document.getElementById('activity').selectedIndex = 0;
  document.getElementById('item').innerHTML = '<option value="">-- เลือกรายการ --</option>';
  document.getElementById('summary').style.display = 'none';
  document.getElementById('form').style.display = 'block';
  checkButtons();
}

// =========================================================================
// ส่วนที่ 2: ระบบตรวจสอบและยกเลิกรายการ
// =========================================================================
async function loadMyBookings() {
  const container = document.getElementById("bookingListContainer");
  const phoneQuery = document.getElementById("searchCancelPhone").value.trim();
  const userIdQuery = profile.userId || "";

  if (!phoneQuery && !userIdQuery) {
    container.innerHTML = `<div class="empty-state">กรุณากรอกเบอร์โทรศัพท์ 10 หลักเพื่อค้นหารายการจอง</div>`;
    return;
  }

  container.innerHTML = `<div class="empty-state">⏳ กำลังค้นหารายการจอง...</div>`;

  try {
    const url = `${GAS_URL}?mode=mybookings&userId=${encodeURIComponent(userIdQuery)}&phone=${encodeURIComponent(phoneQuery)}`;
    const res = await fetch(url, { cache: "no-store" });
    const data = await res.json();
    loadedBookings = Array.isArray(data) ? data : (data.items || []);

    if (loadedBookings.length === 0) {
      container.innerHTML = `<div class="empty-state">ไม่พบรายการที่สำรองไว้ (หรือถูกยกเลิกทั้งหมดแล้ว)</div>`;
      return;
    }

    container.innerHTML = loadedBookings.map((b, idx) => `
      <div class="booking-card" id="bookingCard_${idx}">
        <div class="booking-card-header">
          <span>👤 ${b.inputName}</span>
          <span class="status-badge">${b.status || "ยืนยันแล้ว"}</span>
        </div>
        <div>📱 เบอร์โทร: ${b.phone}</div>
        <div>🎀 กิจกรรม: <strong>${b.activity}</strong></div>
        <div>🎁 รายการ: ${b.item}</div>
        <div>🚌 เวลาออกเดินทาง: ${b.travelTime || "-"}</div>
        <button type="button" class="btn-cancel-item" onclick="cancelBookingItem(${idx}, this)">
          ❌ ยกเลิกรายการนี้
        </button>
      </div>
    `).join("");
  } catch (err) {
    console.error("Load bookings error:", err);
    container.innerHTML = `<div class="empty-state">⚠️ โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</div>`;
  }
}

async function cancelBookingItem(index, btnEl) {
  const item = loadedBookings[index];
  if (!item) return;

  const ok = confirm(`ยืนยันการยกเลิกรายการนี้ใช่หรือไม่?

👤 ${item.inputName}
🎀 ${item.activity}
🎁 ${item.item}`);
  if (!ok) return;

  btnEl.disabled = true;
  btnEl.innerText = "⏳ กำลังยกเลิกรายการ...";

  try {
    // 1. อัปเดตสถานะใน Google Sheets เป็น "ยกเลิกแล้ว"
    await fetch(GAS_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        action: "cancelBooking",
        row: item.row,
        userId: profile.userId || item.userId || "",
        displayName: profile.displayName || "",
        inputName: item.inputName,
        phone: item.phone,
        activity: item.activity,
        item: item.item,
        travelTime: item.travelTime
      })
    });

    // 2. ส่งข้อความแจ้งยกเลิกเข้าแชต LINE (ไม่เสียโควต้า และให้ AutoReply ตอบรับกลับ)
    const cancelMsg = [
      "❌แจ้งยกเลิกร่วมกิจกรรม",
      `👤 ${item.inputName}`,
      `📱 ${item.phone}`,
      `🎀 ${item.activity}`,
      `🎁 ${item.item}`
    ].join("
");

    if (typeof liff !== "undefined" && liff.isInClient()) {
      try {
        await liff.sendMessages([{ type: "text", text: cancelMsg }]);
      } catch (e) {
        console.error("Send cancel message error:", e);
      }
    }

    alert("ยกเลิกรายการเรียบร้อยแล้วครับ");
    loadMyBookings();
  } catch (err) {
    console.error("Cancel error:", err);
    alert("เกิดข้อผิดพลาดในการยกเลิก กรุณาลองใหม่");
    btnEl.disabled = false;
    btnEl.innerText = "❌ ยกเลิกรายการนี้";
  }
}

init();
