(() => {
  const config = window.APP_CONFIG || {};
  const configured = config.SUPABASE_URL &&
    config.SUPABASE_ANON_KEY &&
    !config.SUPABASE_URL.startsWith("COLE_") &&
    !config.SUPABASE_ANON_KEY.startsWith("COLE_");

  const roomsEl = document.getElementById("rooms");
  const summaryTitle = document.getElementById("summary-title");
  const summarySubtitle = document.getElementById("summary-subtitle");
  const connectionEl = document.getElementById("connection");
  const toastEl = document.getElementById("toast");

  let supabase = null;
  let rooms = [];
  let busy = new Set();
  let toastTimer;

  const names = ["Suíte 1", "Suíte 2", "Suíte 3", "Suíte 4"];

  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2800);
  }

  function updateSummary() {
    const occupied = rooms.filter(r => r.occupied).length;
    const free = rooms.length - occupied;
    if (!rooms.length) {
      summaryTitle.textContent = "Aguardando os banheiros";
      summarySubtitle.textContent = "A situação aparecerá aqui.";
    } else if (occupied === 0) {
      summaryTitle.textContent = "Todos os chuveiros estão livres";
      summarySubtitle.textContent = `${free} de ${rooms.length} disponíveis`;
    } else {
      summaryTitle.textContent = `${occupied} ${occupied === 1 ? "chuveiro em uso" : "chuveiros em uso"}`;
      summarySubtitle.textContent = `${free} ${free === 1 ? "disponível" : "disponíveis"} no momento`;
    }
  }

  function avatar(occupied) {
    return `
      <div class="avatar ${occupied ? "taking" : "free"}" aria-hidden="true">
        <div class="shower-head"><span></span><span></span><span></span></div>
        <div class="water w1"></div><div class="water w2"></div><div class="water w3"></div>
        <svg viewBox="0 0 120 126" class="person">
          <circle cx="60" cy="34" r="19" class="skin"/>
          <path d="M42 30 Q43 8 63 13 Q80 16 79 34 Q70 24 58 25 Q51 33 42 30" class="hair"/>
          <path d="M34 116 Q34 68 60 65 Q86 68 86 116Z" class="body"/>
          <path d="M43 47 Q60 57 77 47" class="face-line"/>
          <circle cx="53" cy="36" r="2" class="eye"/><circle cx="67" cy="36" r="2" class="eye"/>
          <path d="M55 46 Q60 50 65 46" class="smile"/>
          <path d="M47 74 Q60 84 73 74" class="shirt-line"/>
        </svg>
        <div class="towel"></div>
      </div>`;
  }

  function render() {
    updateSummary();
    roomsEl.innerHTML = rooms.map(room => {
      const occupied = !!room.occupied;
      const changing = busy.has(room.id);
      return `
        <article class="room ${occupied ? "occupied" : "available"}">
          <div class="room-top">
            <div>
              <p class="eyebrow">${room.name}</p>
              <h3>${occupied ? "Tem gente tomando banho" : "Chuveiro livre"}</h3>
            </div>
            <span class="status ${occupied ? "status-busy" : "status-free"}">
              <i></i>${occupied ? "EM USO" : "LIVRE"}
            </span>
          </div>
          ${avatar(occupied)}
          <button class="toggle ${occupied ? "release" : "start"}"
            data-id="${room.id}" ${changing ? "disabled" : ""}>
            ${changing ? "Atualizando…" : occupied ? "Liberar banheiro" : "Começar banho"}
          </button>
        </article>`;
    }).join("");

    roomsEl.querySelectorAll("button[data-id]").forEach(button => {
      button.addEventListener("click", () => toggleRoom(Number(button.dataset.id)));
    });
  }

  async function loadRooms() {
    const { data, error } = await supabase.from("showers").select("*").order("id");
    if (error) throw error;
    rooms = data || [];
    render();
  }

  async function toggleRoom(id) {
    const room = rooms.find(r => r.id === id);
    if (!room || busy.has(id)) return;

    const next = !room.occupied;
    if (next && rooms.some(r => r.occupied && r.id !== id)) {
      toast("Atenção: outro chuveiro já está em uso. Confira o painel antes de continuar.");
      // Não bloqueia a escolha: o painel é um aviso colaborativo, não um intertravamento.
    }

    busy.add(id);
    render();
    const { data, error } = await supabase
      .from("showers")
      .update({ occupied: next, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("occupied", room.occupied)
      .select()
      .maybeSingle();

    busy.delete(id);

    if (error) {
      toast("Não foi possível atualizar. Verifique sua conexão.");
      await loadRooms();
      return;
    }
    if (!data) {
      toast("Esse banheiro acabou de ser atualizado em outro celular. Confira o painel.");
      await loadRooms();
      return;
    }

    rooms = rooms.map(r => r.id === id ? data : r);
    render();
    toast(next ? `${room.name}: banho iniciado.` : `${room.name}: banheiro liberado.`);
  }

  async function start() {
    if (!configured || !window.supabase) {
      connectionEl.textContent = "Falta configurar o Supabase";
      roomsEl.innerHTML = `<div class="setup-message">
        <strong>Quase pronto!</strong>
        <p>Configure a URL e a chave pública no arquivo <code>config.js</code> e execute o SQL incluído em <code>supabase.sql</code>.</p>
      </div>`;
      summaryTitle.textContent = "Painel ainda não conectado";
      summarySubtitle.textContent = "Finalize a configuração para compartilhar os estados.";
      return;
    }

    supabase = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
    try {
      await loadRooms();
      connectionEl.textContent = "Conectado";
      connectionEl.classList.add("connected");
    } catch (error) {
      connectionEl.textContent = "Erro de conexão";
      roomsEl.innerHTML = `<div class="setup-message"><strong>Não foi possível carregar.</strong><p>Confira as configurações e as instruções do README.</p></div>`;
      console.error(error);
      return;
    }

    supabase.channel("showers-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "showers" }, payload => {
        if (payload.new && payload.new.id) {
          rooms = rooms.map(r => r.id === payload.new.id ? payload.new : r);
          render();
        } else {
          loadRooms().catch(console.error);
        }
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED") {
          connectionEl.textContent = "Conectado · ao vivo";
          connectionEl.classList.add("connected");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          connectionEl.textContent = "Reconectando…";
          connectionEl.classList.remove("connected");
        }
      });
  }

  start();
})();