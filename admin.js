(() => {
  const cfg = window.APP_CONFIG || {};
  const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes("YOUR-PROJECT") && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const $ = (id) => document.getElementById(id);
  if (!configured || !window.supabase) {
    $("loginStatus").textContent = "Сначала заполни supabase-config.js по инструкции SETUP.md.";
    $("login").disabled = true;
    return;
  }
  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const categoryNames = {time:"Время",place:"Место",mood:"Настроение"};
  const settingFields = [
    ["eyebrow","Надпись сверху"],["opening_title","Заголовок первого экрана"],["opening_text","Текст первого экрана"],
    ["question","Вопрос"],["date_title","Заголовок выбора даты"],["date_text","Текст выбора даты"],
    ["place_title","Заголовок выбора места"],["place_text","Текст выбора места"],["mood_title","Заголовок настроения"],
    ["mood_text","Текст настроения"],["final_title","Финальный заголовок"],["final_text","Финальный текст"],
    ["final_extra","Дополнительная фраза"],["signature","Подпись"]
  ];
  let settings = [];
  let options = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  $("login").onclick = async () => {
    $("loginStatus").textContent = "Проверяю данные…";
    const {error} = await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
    if (error) {$("loginStatus").textContent = error.message;return;}
    await boot();
  };
  $("logout").onclick = async () => { await db.auth.signOut(); $("dashboard").classList.add("hidden"); $("loginPanel").classList.remove("hidden"); };
  async function boot() {
    const {data:{user}} = await db.auth.getUser();
    if (!user) return;
    $("who").textContent = "Вошёл как " + user.email;
    $("loginPanel").classList.add("hidden"); $("dashboard").classList.remove("hidden");
    await Promise.all([loadOptions(),loadSettings(),loadResponses()]);
  }
  async function loadOptions() {
    const {data,error} = await db.from("invitation_options").select("*").order("category").order("sort_order");
    if(error){$("optionStatus").textContent=error.message;return;}
    options=data||[];
    for(const category of ["time","place","mood"]) {
      $(category+"Options").innerHTML = options.filter(o=>o.category===category).map(o=>`<div class="option"><span>${esc(o.icon)}</span><div class="details"><strong>${esc(o.label)} ${o.is_active?"":"(скрыт)"}</strong><small>${esc(o.description)}</small></div><button class="btn secondary" data-edit="${o.id}">Изменить</button><button class="btn secondary" data-toggle="${o.id}">${o.is_active?"Скрыть":"Включить"}</button><button class="btn danger" data-delete="${o.id}">×</button></div>`).join("") || '<p class="muted">Нет вариантов.</p>';
    }
    document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editOption(b.dataset.edit));
    document.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=()=>toggleOption(b.dataset.toggle));
    document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteOption(b.dataset.delete));
  }
  function editOption(id) {
    const o=options.find(x=>x.id===id); if(!o)return;
    $("editingId").value=o.id;$("category").value=o.category;$("label").value=o.label;
    $("description").value=o.description||"";$("icon").value=o.icon||"✨";
    $("addOption").textContent="Сохранить изменения";$("cancelEdit").classList.remove("hidden");
    $("optionStatus").textContent="Редактирование варианта: "+o.label;$("label").focus();
  }
  $("cancelEdit").onclick=()=>{
    $("editingId").value="";$("label").value="";$("description").value="";$("icon").value="✨";
    $("addOption").textContent="Добавить вариант";$("cancelEdit").classList.add("hidden");$("optionStatus").textContent="";
  };
  async function toggleOption(id) {
    const o=options.find(x=>x.id===id); if(!o)return;
    const {error}=await db.from("invitation_options").update({is_active:!o.is_active}).eq("id",id);
    $("optionStatus").textContent=error?error.message:"Статус изменён."; await loadOptions();
  }
  async function deleteOption(id) {
    if(!confirm("Удалить этот вариант?"))return;
    const {error}=await db.from("invitation_options").delete().eq("id",id);
    $("optionStatus").textContent=error?error.message:"Вариант удалён."; await loadOptions();
  }
  $("addOption").onclick=async()=>{
    const label=$("label").value.trim(); if(!label){$("optionStatus").textContent="Укажи название.";return;}
    const category=$("category").value;
    const values={category,label,description:$("description").value.trim(),icon:$("icon").value.trim()||"✨"};
    const editingId=$("editingId").value;
    const result=editingId
      ? await db.from("invitation_options").update(values).eq("id",editingId)
      : await db.from("invitation_options").insert({...values,sort_order:options.filter(o=>o.category===category).length+1});
    $("optionStatus").textContent=result.error?result.error.message:(editingId?"Вариант обновлён.":"Вариант добавлен.");
    if(!result.error){$("editingId").value="";$("label").value="";$("description").value="";$("icon").value="✨";$("addOption").textContent="Добавить вариант";$("cancelEdit").classList.add("hidden");await loadOptions();}
  };
  async function loadSettings() {
    const {data,error}=await db.from("invitation_settings").select("*");
    if(error){$("settingsStatus").textContent=error.message;return;}
    settings=data||[];
    $("settingsFields").innerHTML=settingFields.map(([key,title])=>{
      const value=settings.find(x=>x.setting_key===key)?.setting_value||"";
      return `<label>${esc(title)}<textarea class="field" rows="2" data-setting="${key}">${esc(value)}</textarea></label>`;
    }).join("");
  }
  $("saveSettings").onclick=async()=>{
    const updates=[...document.querySelectorAll("[data-setting]")].map(el=>({setting_key:el.dataset.setting,setting_value:el.value,updated_at:new Date().toISOString()}));
    const {error}=await db.from("invitation_settings").upsert(updates,{onConflict:"setting_key"});
    $("settingsStatus").textContent=error?error.message:"Тексты сохранены.";
  };
  async function loadResponses() {
    const {data,error}=await db.from("invitation_responses").select("*").order("created_at",{ascending:false});
    if(error){$("responses").textContent=error.message;return;}
    $("responseCount").textContent=data.length;
    $("responses").innerHTML=data.length?data.map(r=>`<div class="response"><strong>${esc(new Date(r.created_at).toLocaleString("ru-RU"))}</strong><div>Дата встречи: ${esc(r.meeting_date)}</div><div>Время: ${esc(r.meeting_time)}</div><div>Место: ${esc(r.place)}</div><div>Настроение: ${esc(r.mood)}</div></div>`).join(""):"Пока ответов нет.";
  }
  $("refresh").onclick=loadResponses;
  db.auth.onAuthStateChange((_event,session)=>{if(session)setTimeout(boot,0);});
  boot();
})();