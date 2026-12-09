const LIFF_ID = "2008940385-hkDtMTsg";
const GAS_URL = "https://script.google.com/macros/s/AKfycbyygVxywjy4MKAcxTmr7Idu_LPtK_AECsomy4CL_mSzom5XBZdmE8P-xDttAfAhcyxp/exec";
const STORAGE_KEY = "vmove_user_info_v1";

let profile = {};
let activities = [];
let allEntries = [];

// โหลดชื่อและเบอร์โทรที่เคยกรอกไว้ในเครื่องของผู้ใช้เอง
function loadSavedUserInfo() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.inputName) document.getElementById('inputName').value = saved.inputName;
    if (saved.phone) document.getElementById('phone').value = saved.phone;
  } catch (e) {}
}

// บันทึกชื่อและเบอร์โทรล่าสุดเก็บไว้ในเครื่องของผู้ใช้เอง
function saveUserInfoLocally(inputName, phone) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ inputName, phone }));
  } catch (e) {}
}

// เริ่มต้นระบบ LIFF และโหลดรายการกิจกรรมจาก Google Sheets
async function init() {
  loadSavedUserInfo();
  try {
    await liff.init({ liffId: LIFF_ID });
    if (!liff.isLoggedIn()) {
      liff.login();
      return;
    }
    profile = await liff.getProfile();
    if (profile.displayName) {
      document.getElementById('lineNameDisplay').innerText = "สวัสดี " + profile.displayName;
    }
    loadActivities();
  } catch (error) {
    console.error('LIFF init error:', error);
    loadActivities();
  }
}

async function loadActivities() {
  try {
    const res = await fetch(GAS_URL + "?mode=activity");
    if (res.ok) {
      activities = await res.json();
    } else {
      throw new Error();
    }
    renderActivityOptions();
  } catch (error) {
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

// ล้างช่องชื่อและเบอร์โทรเพื่อกรอกคนถัดไป (รายการที่เพิ่มไว้แล้วของคนก่อนหน้ายังคงอยู่)
function clearPersonInputs() {
  document.getElementById('inputName').value = '';
  document.getElementById('phone').value = '';
  document.getElementById('activity').selectedIndex = 0;
  document.getElementById('item').innerHTML = '<option value="">-- เลือกรายการ --</option>';
  document.getElementById('inputName').focus();
  checkButtons();
}

// เพิ่มรายการลงตะกร้าสะสม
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

  // คงชื่อ เบอร์โทร และกิจกรรมเดิมไว้ เพื่อให้เลือกรายการเดินทางเพิ่มต่อได้ทันที
  document.getElementById('item').selectedIndex = 0;

  renderCart();
  checkButtons();
}

function removeEntry(index) {
  allEntries.splice(index, 1);
  renderCart();
  checkButtons();
}

// จัดกลุ่มข้อมูลตามรายชื่อ + เบอร์โทร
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

// สร้างข้อความสำหรับส่งเข้าแชต LINE (แยกตามรายชื่อ และรวมกิจกรรมเดียวกันให้แสดงเวลาออกเดินทางครั้งเดียว)
// หมายเหตุ: ตัดข้อความแจ้งเตือน 30 นาทีออก เพื่อให้ฝั่ง LINE OA Webhook ตอบกลับอัตโนมัติแทน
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

// บันทึกลง Google Sheets และส่งข้อความแยกตามรายชื่อเข้าแชต LINE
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
    // 1. บันทึกลง Google Sheets ทีละรายการ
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

    // 2. ส่งเข้า LINE แยก 1 ข้อความ ต่อ 1 รายชื่อ (ชุดละไม่เกิน 5 ข้อความตามข้อกำหนดของ LINE)
    let statusMsg = `ส่งแยก ${messagesPerPerson.length} ข้อความ (ตามรายชื่อ) เข้าแชต LINE เรียบร้อยแล้ว`;

    if (typeof liff !== "undefined" && liff.isInClient()) {
      try {
        for (let i = 0; i < messagesPerPerson.length; i += 5) {
          const chunk = messagesPerPerson.slice(i, i + 5).map(text => ({
            type: "text",
            text
          }));
          await liff.sendMessages(chunk);
        }
      } catch (err) {
        console.error(err);
        statusMsg = "บันทึกชีตแล้ว แต่ส่งข้อความเข้าแชตไม่สำเร็จ";
      }
    } else {
      statusMsg = "บันทึกชีตแล้ว (เปิดนอกแอป LINE จึงไม่ส่งเข้าแชต)";
    }

    document.getElementById('form').style.display = "none";
    document.getElementById('lineNameDisplay').style.display = "none";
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
  document.getElementById('lineNameDisplay').style.display = 'block';
  checkButtons();
}

init();
