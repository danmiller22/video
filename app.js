const STR = {
  ru: {
    subtitle: "Drop / Hook — Video",
    policy: "Отправь видео — оно улетит в Telegram. Локация обязательна.",
    lblType: "Тип",
    lblTruck: "Truck #",
    lblFirst: "Имя",
    lblLast: "Фамилия",
    lblPick: 'Берёт трейлер (если нет — напиши "нет")',
    lblDrop: 'Оставил трейлер (если нет — напиши "нет")',
    lblNotes: "Примечания",
    btnLoc: "Локация",
    locNeed: "Нужно разрешение на геолокацию",
    locGetting: "Получаем…",
    locOk: "Локация добавлена",
    videoTitle: "Выберите 1 видео (mp4/mov/webm)",
    videoNone: "Видео не выбрано",
    videoChosen: (n)=>`Выбрано: ${n}`,
    send: "Отправить",
    sending: "Отправка…",
    uploading: "Загрузка…",
    done: "Готово ✔",
    err: "Ошибка: ",
  },
  en: {
    subtitle: "Drop / Hook — Video",
    policy: "Submit a video — it will be sent to Telegram. Location is required.",
    lblType: "Type",
    lblTruck: "Truck #",
    lblFirst: "First name",
    lblLast: "Last name",
    lblPick: 'Trailer picked (if none — type "none")',
    lblDrop: 'Trailer dropped (if none — type "none")',
    lblNotes: "Notes",
    btnLoc: "Location",
    locNeed: "Allow location access",
    locGetting: "Getting…",
    locOk: "Location attached",
    videoTitle: "Select 1 video (mp4/mov/webm)",
    videoNone: "No video selected",
    videoChosen: (n)=>`Selected: ${n}`,
    send: "Send",
    sending: "Sending…",
    uploading: "Uploading…",
    done: "Done ✔",
    err: "Error: ",
  }
};

let lang = localStorage.getItem("lang") || "ru";
if (!STR[lang]) lang = "ru";

const $ = (id) => document.getElementById(id);

function applyLang(){
  const t = STR[lang];
  $("subtitle").textContent = t.subtitle;
  $("policy").textContent = t.policy;
  $("lblType").textContent = t.lblType;
  $("lblTruck").textContent = t.lblTruck;
  $("lblFirst").textContent = t.lblFirst;
  $("lblLast").textContent = t.lblLast;
  $("lblPick").textContent = t.lblPick;
  $("lblDrop").textContent = t.lblDrop;
  $("lblNotes").textContent = t.lblNotes;
  $("btnLoc").textContent = t.btnLoc;
  $("locHint").textContent = t.locNeed;
  $("videoTitle").textContent = t.videoTitle;
  $("btnSend").textContent = t.send;

  document.querySelectorAll(".seg").forEach(btn=>{
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });
  localStorage.setItem("lang", lang);
}

document.querySelectorAll(".seg").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    lang = btn.dataset.lang;
    applyLang();
  });
});

applyLang();

// Video selection
$("video").addEventListener("change", (e)=>{
  const f = e.target.files?.[0];
  const t = STR[lang];
  $("videoHint").textContent = f ? t.videoChosen(f.name) : t.videoNone;
});

// Location
$("btnLoc").addEventListener("click", async ()=>{
  const t = STR[lang];
  const btn = $("btnLoc");
  btn.disabled = true;
  btn.textContent = t.locGetting;

  if (!("geolocation" in navigator)){
    $("locHint").textContent = t.locNeed;
    btn.disabled = false;
    btn.textContent = t.btnLoc;
    return;
  }

  const getOnce = (opts)=>new Promise((resolve,reject)=>{
    navigator.geolocation.getCurrentPosition(resolve, reject, opts);
  });

  try{
    const pos = await getOnce({ enableHighAccuracy:true, timeout:12000, maximumAge:0 });
    const { latitude, longitude, accuracy } = pos.coords;
    $("lat").value = String(latitude);
    $("lng").value = String(longitude);
    $("locHint").textContent = `📍 ${latitude.toFixed(5)}, ${longitude.toFixed(5)} (~${Math.round(accuracy||0)}m) — ${t.locOk}`;
    btn.classList.add("ok");
  }catch(_e){
    $("locHint").textContent = t.locNeed;
  }finally{
    btn.disabled = false;
    btn.textContent = t.btnLoc;
  }
});

// Submit
$("form").addEventListener("submit", async (e)=>{
  e.preventDefault();
  const t = STR[lang];

  $("ok").hidden = true;
  $("err").hidden = true;
  $("err").textContent = "";

  const lat = $("lat").value;
  const lng = $("lng").value;
  if (!lat || !lng){
    $("err").hidden = false;
    $("err").textContent = t.err + t.locNeed;
    return;
  }

  const btn = $("btnSend");
  btn.disabled = true;
  btn.textContent = t.sending;

  try{
    const fd = new FormData(e.target);
    const resp = await fetch("/submit", { method:"POST", body: fd });
    const text = await resp.text();
    if (!resp.ok) throw new Error(text || "submit failed");
    try{
      const j = JSON.parse(text);
      if (!j?.ok) throw new Error(j?.error || text || "submit failed");
    }catch(_e){}
    $("ok").hidden = false;
    $("ok").textContent = t.done;
    e.target.reset();
    $("videoHint").textContent = t.videoNone;
  }catch(err){
    $("err").hidden = false;
    $("err").textContent = t.err + (err?.message || String(err));
  }finally{
    btn.disabled = false;
    btn.textContent = t.send;
  }
});
