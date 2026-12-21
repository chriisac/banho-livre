(() => {
  const config = window.APP_CONFIG || {};
  const configured = config.SUPABASE_URL && config.SUPABASE_ANON_KEY &&
    !config.SUPABASE_URL.startsWith("COLE_") && !config.SUPABASE_ANON_KEY.startsWith("COLE_");

  const $ = id => document.getElementById(id);
  const roomsEl = $("rooms"), queueEl = $("queue-list");
  const summaryTitle = $("summary-title"), summarySubtitle = $("summary-subtitle");
  const connectionEl = $("connection"), toastEl = $("toast");
  const queueStatus = $("queue-status"), joinButton = $("join-queue"), leaveButton = $("leave-queue");
  const avatarPicker = $("avatar-picker"), notificationButton = $("enable-notifications");

  let supabase = null, rooms = [], queue = [], busy = new Set(), toastTimer;
  let previousRoomStates = null;
  let loadPromise = null, refreshQueued = false, refreshTimer = null;
  let myClientId = localStorage.getItem("banhoLivreClientId");
  if (!myClientId) {
    myClientId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    localStorage.setItem("banhoLivreClientId", myClientId);
  }
  let myAvatar = Number(localStorage.getItem("banhoLivreAvatar") || (1 + Math.floor(Math.random() * 3)));
  let lastNotifiedTurn = localStorage.getItem("banhoLivreNotifiedTurn") || "";
  let audioContext = null;

  const avatarColors = {1: "mint", 2: "coral", 3: "violet"};
  const avatarNames = {1: "Verde", 2: "Laranja", 3: "Roxo"};

  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }

  function personIcon(color, small = false) {
    return `<svg class="queue-person ${avatarColors[color]} ${small ? "small" : ""}" viewBox="0 0 64 72" aria-hidden="true">
      <circle cx="32" cy="19" r="13" class="person-skin"/>
      <path d="M19 18Q19 2 34 5Q47 7 45 21Q38 14 30 14Q25 20 19 18" class="person-hair"/>
      <path d="M10 70Q11 39 32 38Q53 39 54 70Z" class="person-shirt"/>
      <circle cx="27" cy="21" r="1.7" class="person-eye"/><circle cx="37" cy="21" r="1.7" class="person-eye"/>
      <path d="M28 29Q32 32 36 29" class="person-mouth"/>
    </svg>`;
  }

  function showerAvatar(occupied) {
    return `<div class="avatar ${occupied ? "taking" : "free"}" aria-hidden="true">
      <div class="shower-head"><span></span><span></span><span></span></div>
      <div class="water w1"></div><div class="water w2"></div><div class="water w3"></div>
      <svg viewBox="0 0 120 126" class="person">
        <circle cx="60" cy="34" r="19" class="skin"/><path d="M42 30Q43 8 63 13Q80 16 79 34Q70 24 58 25Q51 33 42 30" class="hair"/>
        <path d="M34 116Q34 68 60 65Q86 68 86 116Z" class="body"/><path d="M43 47Q60 57 77 47" class="face-line"/>
        <circle cx="53" cy="36" r="2" class="eye"/><circle cx="67" cy="36" r="2" class="eye"/>
        <path d="M55 46Q60 50 65 46" class="smile"/><path d="M47 74Q60 84 73 74" class="shirt-line"/>
      </svg><div class="towel"></div></div>`;
  }

  function elapsed(iso) {
    if (!iso) return "";
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    const mins = Math.floor(seconds / 60), hrs = Math.floor(mins / 60);
    if (hrs) return `${hrs}h ${mins % 60}min`; 
    if (mins) return `${mins} min`;
    return `${seconds}s`;
  }

  function updateSummary() {
    const occupied = rooms.filter(r => r.occupied).length, free = rooms.length - occupied;
    if (!rooms.length) { summaryTitle.textContent = "Aguardando os banheiros"; summarySubtitle.textContent = "A situação aparecerá aqui."; }
    else if (!occupied) { summaryTitle.textContent = "Todos os chuveiros estão livres"; summarySubtitle.textContent = `${free} de ${rooms.length} disponíveis`; }
    else { summaryTitle.textContent = `${occupied} ${occupied === 1 ? "chuveiro em uso" : "chuveiros em uso"}`; summarySubtitle.textContent = `${free} ${free === 1 ? "disponível" : "disponíveis"} no momento`; }
  }

  function renderRooms() {
    updateSummary();
    roomsEl.innerHTML = rooms.map(room => {
      const occupied = !!room.occupied, changing = busy.has(room.id);
      return `<article class="room ${occupied ? "occupied" : "available"}" data-room="${room.id}">
        <div class="room-top"><div><p class="eyebrow">${room.name}</p><h3>${occupied ? "Tem gente tomando banho" : "Chuveiro livre"}</h3></div>
          <span class="status ${occupied ? "status-busy" : "status-free"}"><i></i>${occupied ? "EM USO" : "LIVRE"}</span></div>
        ${showerAvatar(occupied)}
        ${occupied ? `<div class="room-meta"><strong data-timer="${room.updated_at}">⏱ ${elapsed(room.updated_at)}</strong></div>` : ""}
        <button class="toggle ${occupied ? "release" : "start"}" data-id="${room.id}" ${changing ? "disabled" : ""}>
          ${changing ? "Atualizando…" : occupied ? "Liberar banheiro" : "Começar banho"}
        </button></article>`;
    }).join("");
    roomsEl.querySelectorAll("button[data-id]").forEach(b => b.addEventListener("click", () => toggleRoom(Number(b.dataset.id))));
  }

  function renderQueue(wasReleased = false) {
    $("queue-count").textContent = `${queue.length} ${queue.length === 1 ? "NA FILA" : "NA FILA"}`;
    const mine = queue.find(q => q.client_id === myClientId);
    const index = mine ? queue.findIndex(q => q.client_id === myClientId) : -1;
    joinButton.hidden = !!mine;
    leaveButton.hidden = !mine;
    avatarPicker.hidden = !!mine;
    if (mine) {
      queueStatus.innerHTML = `${personIcon(mine.avatar_color, true)} Você está na fila: <strong>${index + 1}º lugar</strong> de ${queue.length}.`;
    } else if (queue.length) {
      queueStatus.textContent = `${queue.length} ${queue.length === 1 ? "pessoa aguardando" : "pessoas aguardando"}. Entre na fila para garantir sua vez.`;
    } else {
      queueStatus.textContent = "Ninguém na fila. Se todos os chuveiros estiverem ocupados, entre aqui.";
    }
    if (!queue.length) {
      queueEl.innerHTML = `<div class="queue-empty">A fila está vazia por enquanto.</div>`;
    } else {
      queueEl.innerHTML = queue.map((q, i) => `<div class="queue-item ${q.client_id === myClientId ? "is-me" : ""}">
        <span class="queue-position">${i + 1}</span>${personIcon(q.avatar_color)}
        <span class="queue-label">${q.client_id === myClientId ? "Você" : `Pessoa ${i + 1}`}</span>
        ${i === 0 ? `<span class="next-tag">PRÓXIMO</span>` : ""}
      </div>`).join("");
    }
    checkMyTurn(wasReleased);
  }

  function renderAvatarPicker() {
    avatarPicker.innerHTML = [1,2,3].map(c => `<button type="button" class="avatar-choice ${myAvatar === c ? "selected" : ""}" data-avatar="${c}" aria-label="Avatar ${avatarNames[c]}">${personIcon(c)}</button>`).join("");
    avatarPicker.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      myAvatar = Number(b.dataset.avatar); localStorage.setItem("banhoLivreAvatar", String(myAvatar)); renderAvatarPicker();
    }));
  }

  function checkMyTurn(wasReleased = false) {
    // Só avisa quando uma suíte muda de ocupada para livre.
    // Entrar em primeiro lugar enquanto já existe suíte livre não dispara aviso.
    if (!wasReleased) return;
    const first = queue[0];
    const hasFree = rooms.some(r => !r.occupied);
    const isMyTurn = first && first.client_id === myClientId && hasFree;
    if (!isMyTurn) return;
    const turnKey = first.ticket_id;
    if (lastNotifiedTurn === turnKey) return;
    lastNotifiedTurn = turnKey; localStorage.setItem("banhoLivreNotifiedTurn", turnKey);
    toast("Chegou sua vez! Um chuveiro está livre.");
    if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
    playChime();
    if ("Notification" in window && Notification.permission === "granted") {
      try { new Notification("Banho Livre 🚿", { body: "Chegou sua vez! Um chuveiro está livre. Abra o painel e escolha uma suíte." }); } catch (_) {}
    }
  }

  function playChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioContext = audioContext || new Ctx();
      if (audioContext.state === "suspended") audioContext.resume();
      const now = audioContext.currentTime;
      [660, 880].forEach((freq, i) => {
        const osc = audioContext.createOscillator(), gain = audioContext.createGain();
        osc.frequency.value = freq; osc.type = "sine";
        gain.gain.setValueAtTime(0.0001, now + i * .16);
        gain.gain.exponentialRampToValueAtTime(.12, now + i * .16 + .025);
        gain.gain.exponentialRampToValueAtTime(.0001, now + i * .16 + .24);
        osc.connect(gain); gain.connect(audioContext.destination); osc.start(now + i * .16); osc.stop(now + i * .16 + .26);
      });
    } catch (_) {}
  }

  async function loadAll() {
    // Serializa leituras que chegam juntas durante eventos Realtime ou retomada do celular.
    if (loadPromise) { refreshQueued = true; return loadPromise; }
    loadPromise = (async () => {
      const [r, q] = await Promise.all([
        supabase.from("showers").select("*").order("id"),
        supabase.from("waiting_queue").select("*").order("created_at", { ascending: true })
      ]);
      if (r.error) throw r.error;
      if (q.error) throw q.error;
      rooms = r.data || []; queue = q.data || [];
      const wasReleased = previousRoomStates !== null && rooms.some(room => previousRoomStates.get(room.id) === true && !room.occupied);
      previousRoomStates = new Map(rooms.map(room => [room.id, !!room.occupied]));
      renderRooms(); renderQueue(wasReleased);
    })();
    try { return await loadPromise; }
    finally {
      loadPromise = null;
      if (refreshQueued) {
        refreshQueued = false;
        queueMicrotask(() => loadAll().catch(handleRefreshError));
      }
    }
  }

  function handleRefreshError(error) {
    console.error(error);
    connectionEl.textContent = "Sem sincronização · tentando novamente";
    connectionEl.classList.remove("connected");
  }

  function syncWhenVisible() {
    if (document.visibilityState !== "visible") return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      loadAll().then(() => { connectionEl.textContent = "Conectado · ao vivo"; connectionEl.classList.add("connected"); }).catch(handleRefreshError);
    }, 250);
  }
  async function toggleRoom(id) {
    const room = rooms.find(r => r.id === id); if (!room || busy.has(id)) return;
    if (room.occupied && !window.confirm("Liberar este banheiro?")) return;
    busy.add(id); renderRooms();
    let result;
    if (room.occupied) result = await supabase.rpc("release_shower", { p_shower_id: id });
    else result = await supabase.rpc("start_shower", { p_shower_id: id, p_client_id: myClientId });
    busy.delete(id);
    if (result.error) { toast("Não foi possível atualizar. Verifique a conexão."); await loadAll(); return; }
    if (result.data !== true) { toast("Este banheiro acabou de ser alterado em outro celular. Atualizando…"); await loadAll(); return; }
    await loadAll();
    toast(room.occupied ? `${room.name}: banheiro liberado.` : `${room.name}: banho iniciado.`);
  }

  async function joinQueue() {
    if ("Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch (_) {}
    }
    const ticketId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const { error } = await supabase.rpc("join_waiting_queue", { p_client_id: myClientId, p_ticket_id: ticketId, p_avatar_color: myAvatar });
    if (error) { console.error(error); toast("Não foi possível entrar na fila."); return; }
    await loadAll(); toast("Você entrou na fila!");
  }

  async function leaveQueue() {
    const { error } = await supabase.rpc("leave_waiting_queue", { p_client_id: myClientId });
    if (error) { toast("Não foi possível sair da fila."); return; }
    lastNotifiedTurn = ""; localStorage.removeItem("banhoLivreNotifiedTurn");
    await loadAll(); toast("Você saiu da fila.");
  }

  async function enableNotifications() {
    if (!("Notification" in window)) { toast("Este navegador não oferece notificações."); return; }
    const permission = await Notification.requestPermission();
    if (permission === "granted") { toast("Notificações ativadas neste celular!"); notificationButton.textContent = "Notificações ativadas"; }
    else toast("Permissão de notificação não concedida.");
  }

  async function start() {
    renderAvatarPicker();
    joinButton.addEventListener("click", joinQueue);
    leaveButton.addEventListener("click", leaveQueue);
    notificationButton.addEventListener("click", enableNotifications);
    if (!configured || !window.supabase) {
      connectionEl.textContent = "Falta configurar o Supabase";
      roomsEl.innerHTML = `<div class="setup-message">Configure o Supabase para conectar o painel.</div>`; return;
    }
    supabase = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
    try { await loadAll(); connectionEl.textContent = "Conectado · ao vivo"; connectionEl.classList.add("connected"); }
    catch (e) { console.error(e); connectionEl.textContent = "Erro de conexão"; roomsEl.innerHTML = `<div class="setup-message">Não foi possível carregar. Execute o arquivo supabase-v2.sql no SQL Editor.</div>`; return; }

    supabase.channel("banho-livre-v2")
      .on("postgres_changes", { event: "*", schema: "public", table: "showers" }, () => loadAll().catch(handleRefreshError))
      .on("postgres_changes", { event: "*", schema: "public", table: "waiting_queue" }, () => loadAll().catch(handleRefreshError))
      .subscribe(status => {
        if (status === "SUBSCRIBED") {
          connectionEl.textContent = "Conectado · ao vivo";
          connectionEl.classList.add("connected");
          syncWhenVisible();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          connectionEl.textContent = "Reconectando…";
          connectionEl.classList.remove("connected");
        }
      });

    // O navegador pode suspender WebSocket e JavaScript quando a tela apaga.
    document.addEventListener("visibilitychange", syncWhenVisible);
    window.addEventListener("pageshow", syncWhenVisible);
    window.addEventListener("focus", syncWhenVisible);
    window.addEventListener("online", syncWhenVisible);

    // Consulta de segurança a cada 15 segundos, somente enquanto a página está visível.
    setInterval(() => {
      if (document.visibilityState === "visible") loadAll().catch(handleRefreshError);
    }, 15000);

    // Atualiza apenas o cronômetro do banho em andamento.
    setInterval(() => {
      roomsEl.querySelectorAll("[data-timer]").forEach(el => { el.textContent = `⏱ ${elapsed(el.dataset.timer)}`; });
    }, 1000);
  }
  start();
})();
