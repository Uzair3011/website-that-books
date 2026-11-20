// Private lead dashboard. Reads leads with the admin's own Supabase session (row-level security
// only lets the lead_admin account see them) and listens for inserts, updates and deletes over
// Supabase Realtime, so new leads appear without a refresh. Lead text comes from visitors and AI
// transcripts, so it is only ever rendered with textContent, never as HTML.
(() => {
  const LIMIT = 1000;
  const SOURCES = {
    website: "Website",
    booking: "Booking",
    call: "Call",
    chat: "Chat",
  };
  const STATUSES = {
    new: "New",
    contacted: "Contacted",
    qualified: "Qualified",
    won: "Won",
    lost: "Lost",
  };
  const $ = (selector) => document.querySelector(selector);

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat())
      if (child != null && child !== false) node.append(child);
    return node;
  }

  const safeUrl = (value) => {
    try {
      return new URL(value).protocol === "https:" ? value : null;
    } catch {
      return null;
    }
  };
  const telUrl = (phone) =>
    /^\+\d{8,15}$/.test(phone || "") ? `tel:${phone}` : null;
  const phoneLabel = (phone) =>
    /^\+44\d{10}$/.test(phone || "")
      ? `+44 ${phone.slice(3, 7)} ${phone.slice(7)}`
      : phone || "";

  const dateTime = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const relative = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });
  function ago(iso) {
    const seconds = (Date.parse(iso) - Date.now()) / 1000;
    const steps = [
      [60, "second"],
      [60, "minute"],
      [24, "hour"],
      [7, "day"],
      [4.35, "week"],
      [12, "month"],
      [Infinity, "year"],
    ];
    let value = seconds;
    for (const [size, unit] of steps) {
      if (Math.abs(value) < size)
        return unit === "second"
          ? "just now"
          : relative.format(Math.round(value), unit);
      value /= size;
    }
  }

  const config = document.body.dataset;
  const login = $("#login");
  const app = $("#app");
  if (!config.supabaseUrl || !config.supabaseKey || !window.supabase) {
    login.hidden = false;
    $("#login-error").textContent =
      "The dashboard isn’t connected to the database yet.";
    $("#login-submit").disabled = true;
    return;
  }
  const db = window.supabase.createClient(
    config.supabaseUrl,
    config.supabaseKey,
    {
      auth: { persistSession: true, autoRefreshToken: true },
    },
  );

  const state = {
    leads: new Map(),
    query: "",
    source: "all",
    status: "all",
    openId: null,
    unseen: 0,
    fresh: new Set(),
    channel: null,
    started: false,
    returnFocus: null,
    payments: new Map(),
    paymentMode: "live",
    projects: new Map(),
    openKind: "lead",
  };
  const baseTitle = document.title;

  // ── Auth ────────────────────────────────────────────────────────────────
  const isAdmin = (session) =>
    session?.user?.app_metadata?.role === "lead_admin";

  function showLogin(message = "") {
    stop();
    app.hidden = true;
    login.hidden = false;
    $("#login-error").textContent = message;
    $("#login-email").focus();
  }

  $("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("#login-submit");
    const email = $("#login-email").value.trim();
    const password = $("#login-password").value;
    if (!email || !password) {
      $("#login-error").textContent = "Enter your email and password.";
      return;
    }
    button.disabled = true;
    button.textContent = "Signing in…";
    $("#login-error").textContent = "";
    const { data, error } = await db.auth.signInWithPassword({
      email,
      password,
    });
    button.disabled = false;
    button.textContent = "Sign in";
    if (error) {
      $("#login-error").textContent =
        error.status === 429
          ? "Too many attempts. Wait a few minutes and try again."
          : "Incorrect email or password.";
      return;
    }
    if (!isAdmin(data.session)) {
      await db.auth.signOut();
      $("#login-error").textContent =
        "This account doesn’t have dashboard access.";
      return;
    }
    $("#login-password").value = "";
    start();
  });

  $("#sign-out").addEventListener("click", async () => {
    await db.auth.signOut();
    showLogin();
  });

  db.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT" && state.started)
      showLogin("You’ve been signed out.");
  });

  // ── Data ────────────────────────────────────────────────────────────────
  async function load() {
    const { data, error } = await db
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(LIMIT);
    if (error) {
      if (error.code === "PGRST301" || /JWT/i.test(error.message))
        return showLogin("Your session expired. Sign in again.");
      return banner(
        "Couldn’t load leads. Check your connection; the page will retry when it reconnects.",
      );
    }
    banner("");
    state.leads = new Map(data.map((lead) => [lead.id, lead]));
    render();
    loadPayments();
    loadProjects();
  }

  // ── Payments ────────────────────────────────────────────────────────────
  // Read-only here: only the server (checkout API and verified Stripe webhooks) writes payments.
  const PAYMENT_STATUSES = {
    pending: "Pending",
    processing: "Processing",
    paid: "Paid",
    failed: "Failed",
    expired: "Expired",
    refunded: "Refunded",
    partially_refunded: "Part refunded",
  };
  const money = (minor, currency = "gbp") =>
    new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(minor / 100);

  async function loadPayments() {
    const { data, error } = await db
      .from("payments")
      .select(
        "id, created_at, paid_at, service_name, amount, amount_total, amount_refunded, currency, status, livemode, customer_name, customer_email, business_name, stripe_payment_intent_id, stripe_checkout_session_id, details",
      )
      .order("created_at", { ascending: false })
      .limit(LIMIT);
    if (error) {
      $("#payments-empty").textContent = "Couldn’t load payments.";
      return;
    }
    state.payments = new Map(data.map((payment) => [payment.id, payment]));
    // With no live payments yet, open on the test ones so a test checkout is visible.
    if (!data.some((p) => p.livemode) && data.length) state.paymentMode = "test";
    renderPayments();
  }

  function stripeLink(payment) {
    const base = `https://dashboard.stripe.com${payment.livemode ? "" : "/test"}`;
    if (payment.stripe_payment_intent_id)
      return `${base}/payments/${payment.stripe_payment_intent_id}`;
    if (payment.stripe_checkout_session_id)
      return `${base}/checkout/sessions/${payment.stripe_checkout_session_id}`;
    return null;
  }

  function renderPayments() {
    const all = [...state.payments.values()];
    const counts = {
      live: all.filter((p) => p.livemode).length,
      test: all.filter((p) => !p.livemode).length,
    };
    $("#payment-mode").replaceChildren(
      ...[
        ["live", "Live"],
        ["test", "Test"],
      ].map(([value, label]) =>
        el(
          "button",
          {
            type: "button",
            class: "segment",
            "aria-pressed": String(state.paymentMode === value),
            onclick: () => {
              state.paymentMode = value;
              renderPayments();
              renderProjects();
            },
          },
          label,
          el("span", { class: "count", text: String(counts[value]) }),
        ),
      ),
    );
    const rows = all.filter((p) => p.livemode === (state.paymentMode === "live"));
    $("#payment-rows").replaceChildren(
      ...rows.map((payment) => {
        const link = stripeLink(payment);
        const refunded = payment.amount_refunded
          ? ` (${money(payment.amount_refunded, payment.currency)} refunded)`
          : "";
        return el(
          "tr",
          {},
          el("td", { class: "c-time", title: dateTime.format(new Date(payment.created_at)), text: ago(payment.created_at) }),
          el("td", { text: payment.customer_name || "–" }),
          el(
            "td",
            { class: "c-email" },
            payment.customer_email
              ? el("a", { href: `mailto:${payment.customer_email}`, text: payment.customer_email })
              : "–",
          ),
          el("td", { class: "c-service", text: payment.service_name }),
          el("td", {
            class: "c-amount",
            text: money(payment.amount_total ?? payment.amount, payment.currency) + refunded,
          }),
          el(
            "td",
            {},
            el("span", {
              class: `badge payment-${payment.status}`,
              text: PAYMENT_STATUSES[payment.status] || payment.status,
              title: payment.details?.amountMismatch ? "Charged amount differs from the price list: check in Stripe" : null,
            }),
          ),
          el(
            "td",
            {},
            link ? el("a", { href: link, target: "_blank", rel: "noopener", text: "Open" }) : "–",
          ),
        );
      }),
    );
    $("#payments-empty").hidden = rows.length > 0;
    $("#payments-empty").textContent = `No ${state.paymentMode} payments yet.`;
  }

  function subscribe() {
    state.channel = db
      .channel("leads-dashboard")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leads" },
        (change) => {
          if (change.eventType === "DELETE") {
            state.leads.delete(change.old.id);
            if (state.openId === change.old.id) closeDrawer();
          } else {
            const isNew =
              change.eventType === "INSERT" && !state.leads.has(change.new.id);
            state.leads.set(change.new.id, change.new);
            if (isNew) announce(change.new);
            if (state.openId === change.new.id) renderDrawer();
          }
          render();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payments" },
        (change) => {
          if (change.eventType === "DELETE") state.payments.delete(change.old.id);
          else state.payments.set(change.new.id, change.new);
          renderPayments();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "client_projects" },
        (change) => {
          if (change.eventType === "DELETE") state.projects.delete(change.old.id);
          else state.projects.set(change.new.id, change.new);
          renderProjects();
          // Don't redraw an open project mid-typing; only refresh it if nothing is focused inside.
          if (state.openKind === "project" && state.openId === change.new?.id && !drawer.contains(document.activeElement))
            renderDrawer();
        },
      )
      // The socket joins (SUBSCRIBED) a moment before the database listener is attached, and
      // only this message confirms changes will flow. Re-reading at that point also picks up
      // anything saved in the gap, whether on first load or after a reconnect.
      .on("system", {}, (message) => {
        if (message.extension !== "postgres_changes") return;
        if (message.status === "ok") {
          setLive("live");
          load();
        } else setLive("offline");
      })
      .subscribe((status) => {
        if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status))
          setLive("offline");
      });
  }

  function start() {
    state.started = true;
    login.hidden = true;
    app.hidden = false;
    setLive("connecting");
    load();
    subscribe();
    $("#search").focus({ preventScroll: true });
  }

  function stop() {
    state.started = false;
    if (state.channel) db.removeChannel(state.channel);
    state.channel = null;
    state.leads = new Map();
    state.payments = new Map();
    state.projects = new Map();
    closeDrawer();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !state.started) return;
    state.unseen = 0;
    document.title = baseTitle;
    // Background tabs can drop the socket quietly; resync on return.
    load();
    if ($("#live").dataset.state !== "live") {
      if (state.channel) db.removeChannel(state.channel);
      subscribe();
    }
  });

  async function update(id, changes, failure) {
    const lead = state.leads.get(id);
    if (!lead) return false;
    const previous = { ...lead };
    Object.assign(lead, changes);
    render();
    if (state.openId === id) renderDrawer();
    const { error } = await db.from("leads").update(changes).eq("id", id);
    if (error) {
      state.leads.set(id, previous);
      render();
      if (state.openId === id) renderDrawer();
      toast(failure, "error");
      return false;
    }
    return true;
  }

  async function remove(id) {
    const lead = state.leads.get(id);
    if (
      !lead ||
      !confirm(`Delete the lead from ${lead.name}? This can’t be undone.`)
    )
      return;
    const { error } = await db.from("leads").delete().eq("id", id);
    if (error) return toast("Couldn’t delete that lead.", "error");
    state.leads.delete(id);
    closeDrawer();
    render();
    toast("Lead deleted.");
  }

  // ── Live status, alerts and toasts ──────────────────────────────────────
  function setLive(mode) {
    const live = $("#live");
    live.dataset.state = mode;
    $("#live-label").textContent = {
      live: "Live",
      connecting: "Connecting…",
      offline: "Reconnecting…",
    }[mode];
  }

  function banner(text) {
    $("#banner").textContent = text;
    $("#banner").hidden = !text;
  }

  function toast(text, kind = "") {
    const node = el("div", { class: `toast ${kind}`, text });
    $("#toasts").append(node);
    setTimeout(() => node.remove(), 5000);
  }

  const alertsKey = "veltra-lead-alerts";
  const alertsOn = () => {
    try {
      return (
        localStorage.getItem(alertsKey) === "on" &&
        Notification.permission === "granted"
      );
    } catch {
      return false;
    }
  };
  function renderAlerts() {
    const button = $("#alerts-toggle");
    const on = "Notification" in window && alertsOn();
    button.hidden = !("Notification" in window);
    button.textContent = on ? "Alerts on" : "Alerts off";
    button.setAttribute("aria-pressed", String(on));
  }
  $("#alerts-toggle").addEventListener("click", async () => {
    const enable = !alertsOn();
    if (enable && (await Notification.requestPermission()) !== "granted")
      toast(
        "Allow notifications for this site in your browser settings.",
        "error",
      );
    try {
      localStorage.setItem(alertsKey, enable ? "on" : "off");
    } catch {
      /* Alerts still work for this visit. */
    }
    renderAlerts();
  });
  renderAlerts();

  function announce(lead) {
    state.fresh.add(lead.id);
    setTimeout(() => {
      state.fresh.delete(lead.id);
      document
        .querySelector(`[data-id="${lead.id}"]`)
        ?.classList.remove("fresh");
    }, 6000);
    toast(
      `New lead: ${lead.name} · ${SOURCES[lead.source] || lead.source}`,
      "new",
    );
    if (document.hidden) {
      state.unseen += 1;
      document.title = `(${state.unseen}) ${baseTitle}`;
      if (alertsOn())
        new Notification("New lead", {
          body: `${lead.name} · ${phoneLabel(lead.phone)} · ${SOURCES[lead.source] || ""}`,
          tag: lead.id,
        });
    }
  }

  // ── Filters ─────────────────────────────────────────────────────────────
  const statusFilter = $("#status-filter");
  statusFilter.append(
    el("option", { value: "all", text: "All statuses" }),
    ...Object.entries(STATUSES).map(([value, text]) =>
      el("option", { value, text }),
    ),
  );
  statusFilter.addEventListener("change", () => {
    state.status = statusFilter.value;
    render();
  });
  $("#search").addEventListener("input", (event) => {
    state.query = event.target.value.trim().toLowerCase();
    render();
  });

  function visible() {
    const q = state.query;
    const digits = q.replace(/\D/g, "");
    return [...state.leads.values()]
      .filter((lead) => state.source === "all" || lead.source === state.source)
      .filter((lead) => state.status === "all" || lead.status === state.status)
      .filter((lead) => {
        if (!q) return true;
        const text = [lead.name, lead.email, lead.business_name, lead.service]
          .join(" ")
          .toLowerCase();
        const phone = (lead.phone || "").replace(/\D/g, "");
        // "07123…" should find "+447123…".
        return (
          text.includes(q) ||
          (digits.length >= 3 &&
            (phone.includes(digits) ||
              phone.includes(digits.replace(/^0/, ""))))
        );
      })
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }

  // ── Rendering ───────────────────────────────────────────────────────────
  function statusSelect(lead, className = "status-select") {
    const select = el(
      "select",
      {
        class: className,
        "data-status": lead.status,
        "aria-label": `Status for ${lead.name}`,
      },
      Object.entries(STATUSES).map(([value, text]) =>
        el("option", { value, text, selected: value === lead.status }),
      ),
    );
    select.addEventListener("click", (event) => event.stopPropagation());
    select.addEventListener("keydown", (event) => event.stopPropagation());
    select.addEventListener("change", () =>
      update(lead.id, { status: select.value }, "Couldn’t change the status."),
    );
    return select;
  }

  function sourceBadge(source) {
    return el("span", {
      class: `badge source-${source}`,
      text: SOURCES[source] || source,
    });
  }

  function renderStats() {
    const leads = [...state.leads.values()];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const week = Date.now() - 7 * 864e5;
    $("#stat-today").textContent = leads.filter(
      (l) => Date.parse(l.created_at) >= today.getTime(),
    ).length;
    $("#stat-week").textContent = leads.filter(
      (l) => Date.parse(l.created_at) >= week,
    ).length;
    $("#stat-new").textContent = leads.filter((l) => l.status === "new").length;
    $("#stat-calls").textContent = leads.filter(
      (l) => l.booked_start && Date.parse(l.booked_start) > Date.now(),
    ).length;
  }

  function renderSources() {
    const counts = { all: state.leads.size };
    for (const lead of state.leads.values())
      counts[lead.source] = (counts[lead.source] || 0) + 1;
    $("#source-filter").replaceChildren(
      ...[["all", "All"], ...Object.entries(SOURCES)].map(([value, label]) =>
        el(
          "button",
          {
            type: "button",
            class: "segment",
            "aria-pressed": String(state.source === value),
            onclick: () => {
              state.source = value;
              render();
            },
          },
          label,
          el("span", { class: "count", text: String(counts[value] || 0) }),
        ),
      ),
    );
  }

  function render() {
    if (!state.started) return;
    renderStats();
    renderSources();
    const rows = visible();
    $("#rows").replaceChildren(
      ...rows.map((lead) => {
        const tel = telUrl(lead.phone);
        const row = el(
          "tr",
          {
            "data-id": lead.id,
            class: state.fresh.has(lead.id) ? "fresh" : null,
            tabindex: "0",
            "aria-label": `Open lead from ${lead.name}`,
            onclick: () => openDrawer(lead.id, row),
            onkeydown: (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openDrawer(lead.id, row);
              }
            },
          },
          el(
            "td",
            { class: "c-time", "data-label": "Received" },
            el("time", {
              datetime: lead.created_at,
              title: dateTime.format(new Date(lead.created_at)),
              text: ago(lead.created_at),
            }),
          ),
          el(
            "td",
            { class: "c-name", "data-label": "Name" },
            el("strong", { text: lead.name }),
          ),
          el("td", {
            class: "c-email",
            "data-label": "Email",
            text: lead.email || "—",
          }),
          el(
            "td",
            { class: "c-phone", "data-label": "Phone" },
            tel
              ? el("a", {
                  href: tel,
                  text: phoneLabel(lead.phone),
                  onclick: (e) => e.stopPropagation(),
                })
              : "—",
          ),
          el("td", {
            class: `c-business${lead.business_name ? "" : " is-empty"}`,
            "data-label": "Business",
            text: lead.business_name || "—",
          }),
          el("td", {
            class: `c-service${lead.service ? "" : " is-empty"}`,
            "data-label": "Service",
            text: lead.service || "—",
          }),
          el(
            "td",
            { class: "c-source", "data-label": "Source" },
            sourceBadge(lead.source),
          ),
          el(
            "td",
            { class: "c-status", "data-label": "Status" },
            statusSelect(lead),
          ),
        );
        return row;
      }),
    );
    const empty = $("#empty");
    empty.hidden = rows.length > 0;
    empty.textContent = state.leads.size
      ? "No leads match these filters."
      : "No leads yet. Website enquiries, bookings, calls and chats will appear here the moment they arrive.";
    $("#footnote").textContent =
      state.leads.size >= LIMIT ? `Showing the latest ${LIMIT} leads.` : "";
  }

  // Keep "5 minutes ago" honest without re-rendering everything.
  setInterval(() => {
    document.querySelectorAll("#rows time").forEach((time) => {
      time.textContent = ago(time.getAttribute("datetime"));
    });
  }, 30000);


  // ── Client projects ─────────────────────────────────────────────────────
  // One per paid order. The dashboard reads them directly (row-level security); everything that
  // sends an email or touches files goes through /api/journey with this session's token.
  const STAGES = {
    awaiting_details: "Waiting for details",
    details_received: "Building",
    draft_ready: "Draft sent",
    live: "Live",
    cancelled: "Cancelled",
  };
  const ANSWERS = [
    ["business", "Business name"],
    ["contactName", "Contact name"],
    ["email", "Email"],
    ["phone", "Phone"],
    ["publicContact", "Show customers"],
    ["services", "Services"],
    ["towns", "Towns covered"],
    ["hours", "Opening hours"],
    ["reviews", "Existing reviews"],
    ["hasWebsite", "Has website/domain"],
    ["websiteAddress", "Website"],
    ["domainCompany", "Domain company"],
    ["loginEmail", "Login email"],
    ["accessNotes", "Access notes"],
    ["gbpHas", "Has Google profile"],
    ["gbpLink", "Profile link/name"],
    ["gbpManagerAdded", "Added us as manager"],
    ["gbpNotes", "Profile notes"],
    ["aiFaqs", "AI: questions and answers"],
    ["aiPrices", "AI: prices it may quote"],
    ["aiHandover", "AI: pass straight on"],
    ["aiForwardNumber", "AI: forward calls to"],
    ["crmGap", "Gap between jobs"],
    ["crmNotes", "Booking notes"],
    ["extra", "Anything else"],
  ];
  const DAY_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
  const EMAILS = [
    ["welcome_sent_at", "Welcome"],
    ["reminder_sent_at", "24-hour reminder"],
    ["received_sent_at", "Form received"],
    ["draft_sent_at", "Draft ready"],
    ["live_sent_at", "Go-live handover"],
    ["checkin_sent_at", "7-day check-in"],
  ];
  const dateOnly = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

  async function loadProjects() {
    const { data, error } = await db
      .from("client_projects")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(LIMIT);
    if (error) {
      $("#projects-empty").textContent = "Couldn’t load client projects.";
      return;
    }
    state.projects = new Map(data.map((project) => [project.id, project]));
    renderProjects();
  }

  function renderProjects() {
    const rows = [...state.projects.values()].filter(
      (p) => p.livemode === (state.paymentMode === "live"),
    );
    $("#project-rows").replaceChildren(
      ...rows.map((project) => {
        const row = el(
          "tr",
          {
            "data-id": project.id,
            tabindex: "0",
            "aria-label": `Open project for ${project.business_name || project.customer_name || project.customer_email}`,
            onclick: () => openDrawer(project.id, row, "project"),
            onkeydown: (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openDrawer(project.id, row, "project");
              }
            },
          },
          el("td", { class: "c-time", title: dateTime.format(new Date(project.created_at)), text: ago(project.created_at) }),
          el(
            "td",
            { class: "c-name" },
            el("strong", { text: project.business_name || project.customer_name || "–" }),
            el("div", { class: "muted small", text: project.customer_email }),
          ),
          el("td", { class: "c-service", text: `${project.package_name} · ${project.reference}` }),
          el("td", {}, el("span", { class: `badge stage-${project.stage}`, text: STAGES[project.stage] || project.stage })),
          el("td", {
            text: project.onboarding_submitted_at
              ? `Received ${dateOnly.format(new Date(project.onboarding_submitted_at))}`
              : project.reminder_sent_at
                ? "Waiting (reminded)"
                : "Waiting",
          }),
          el("td", { text: project.go_live_target ? dateOnly.format(new Date(`${project.go_live_target}T12:00:00Z`)) : "–" }),
        );
        return row;
      }),
    );
    $("#projects-empty").hidden = rows.length > 0;
    $("#projects-empty").textContent = `No ${state.paymentMode} client projects yet. They appear when an order is paid.`;
  }

  async function journey(action, body) {
    const { data } = await db.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Please sign in again.");
    const response = await fetch(`/api/journey?action=${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) {
      const error = new Error(result.message || "That didn’t work. Please try again.");
      error.code = result.code;
      throw error;
    }
    if (result.project) {
      state.projects.set(result.project.id, result.project);
      renderProjects();
    }
    return result;
  }

  function labelled(id, label, control, hint) {
    control.id = id;
    return el(
      "div",
      { class: "block" },
      el("label", { for: id, text: label }),
      hint && el("p", { class: "muted small", text: hint }),
      control,
    );
  }
  const input = (props) => el("input", { type: "text", ...props });
  const textarea = (props, value = "") => {
    const node = el("textarea", { rows: "3", ...props });
    node.value = value;
    return node;
  };

  function sendButton(label, run, confirmText) {
    const status = el("span", { class: "muted small", role: "status" });
    const button = el("button", {
      class: "a-btn primary",
      type: "button",
      text: label,
      onclick: async () => {
        if (confirmText && !confirm(confirmText)) return;
        button.disabled = true;
        status.textContent = "Sending…";
        try {
          try {
            await run();
          } catch (error) {
            // The link didn't load for us. Say why, and only send if the admin is sure.
            if (error.code !== "link_unreachable") throw error;
            status.textContent = "";
            if (!confirm(`${error.message}\n\nSend the email anyway?`)) return;
            status.textContent = "Sending…";
            await run({ skipLinkCheck: true });
          }
          status.textContent = "Sent";
          toast("Email sent to the client.");
        } catch (error) {
          status.textContent = "";
          toast(error.message, "error");
        } finally {
          button.disabled = false;
        }
      },
    });
    return el("div", { class: "row" }, button, status);
  }

  function renderProjectDrawer() {
    const project = state.projects.get(state.openId);
    if (!project) return closeDrawer();
    const answers = project.onboarding || {};
    const phone = answers.phone;
    const tel = telUrl(phone);
    $("#drawer-kicker").replaceChildren(
      el("span", { class: `badge stage-${project.stage}`, text: STAGES[project.stage] || project.stage }),
      el("span", { text: ` ${project.package_name} · ref ${project.reference}${project.livemode ? "" : " · TEST"}` }),
    );
    $("#drawer-title").textContent = answers.business || project.business_name || project.customer_name || project.customer_email;

    const contact = el(
      "div",
      { class: "actions" },
      el("a", { class: "a-btn primary", href: `mailto:${project.customer_email}`, text: "Email" }),
      tel && el("a", { class: "a-btn", href: tel, text: "Call" }),
      tel && el("a", { class: "a-btn", href: `https://wa.me/${phone.slice(1)}`, target: "_blank", rel: "noopener noreferrer", text: "WhatsApp" }),
      el("a", { class: "a-btn", href: `/onboarding?t=${encodeURIComponent(project.token)}`, target: "_blank", rel: "noopener", text: "Their form" }),
    );

    const facts = el(
      "dl",
      { class: "facts" },
      field("Customer", project.customer_name),
      field("Email", project.customer_email),
      field("Ordered", dateTime.format(new Date(project.created_at))),
      field("Form", project.onboarding_submitted_at ? dateTime.format(new Date(project.onboarding_submitted_at)) : "Not yet"),
      field("Go-live target", project.go_live_target ? dateOnly.format(new Date(`${project.go_live_target}T12:00:00Z`)) : null),
      project.draft_url && field("Draft", el("a", { href: project.draft_url, target: "_blank", rel: "noopener", text: project.draft_url })),
      project.live_url && field("Live", el("a", { href: project.live_url, target: "_blank", rel: "noopener", text: project.live_url })),
    );

    const emails = el(
      "dl",
      { class: "facts" },
      ...EMAILS.map(([column, label]) =>
        field(label, project[column] ? dateTime.format(new Date(project[column])) : "Not sent"),
      ),
    );

    // Onboarding answers, as the client typed them (textContent only).
    const answerRows = ANSWERS.filter(([key]) => answers[key] !== undefined && answers[key] !== "").map(([key, label]) =>
      field(label, el("span", { class: "prewrap", text: typeof answers[key] === "boolean" ? (answers[key] ? "Yes" : "No") : String(answers[key]) })),
    );
    if (answers.crmServices?.length)
      answerRows.push(field("Services and times", el("span", { class: "prewrap", text: answers.crmServices.map((s) => `${s.name}: ${s.duration}`).join("\n") })));
    if (answers.crmDays && Object.keys(answers.crmDays).length)
      answerRows.push(
        field(
          "Booking days",
          el("span", {
            class: "prewrap",
            text: Object.keys(DAY_NAMES)
              .filter((day) => answers.crmDays[day])
              .map((day) => `${DAY_NAMES[day]}: ${answers.crmDays[day].from} to ${answers.crmDays[day].to}`)
              .join("\n"),
          }),
        ),
      );
    if (answers.loginPasswordSealed) {
      const out = el("span", { class: "prewrap", text: "Encrypted" });
      const reveal = el("button", {
        class: "a-btn",
        type: "button",
        text: "Show password",
        onclick: async () => {
          try {
            const { password } = await journey("reveal", { projectId: project.id });
            out.textContent = password || "(none)";
            reveal.remove();
          } catch (error) {
            toast(error.message, "error");
          }
        },
      });
      answerRows.push(field("Password", el("span", { class: "row" }, out, reveal)));
    }

    const fileList = el("ul", { class: "file-list" });
    const loadFiles = el("button", {
      class: "a-btn",
      type: "button",
      text: `Open files (${(project.files || []).length})`,
      onclick: async () => {
        loadFiles.disabled = true;
        try {
          const { files } = await journey("files", { projectId: project.id });
          fileList.replaceChildren(
            ...(files.length
              ? files.map((file) =>
                  el("li", {}, el("a", { href: file.url, target: "_blank", rel: "noopener", text: file.path.split("/").pop() }), ` (${file.kind})`),
                )
              : [el("li", { class: "muted", text: "No files uploaded." })]),
          );
        } catch (error) {
          toast(error.message, "error");
        } finally {
          loadFiles.disabled = false;
        }
      },
    });

    // Send the draft for review.
    const draftUrl = input({ type: "url", placeholder: "https://…", value: project.draft_url || "" });
    const draftNote = textarea({ placeholder: "Optional note for the client" });
    // Go live and hand over. Running costs and ownership are prefilled from the package.
    const liveUrl = input({ type: "url", placeholder: "https://www.theirbusiness.co.uk", value: project.live_url || project.handover?.liveUrl || "" });
    const domain = textarea({ placeholder: "e.g. yourbusiness.co.uk, registered with IONOS in your name. Renews 3 March each year." }, project.handover?.domain || "");
    const access = textarea({ placeholder: "Which logins they have and where. No passwords: share those on a call or WhatsApp." }, project.handover?.access || "");
    const ownership = textarea({ rows: "3" }, project.handover?.ownership || "");
    const costs = textarea({ rows: "4", placeholder: "One cost per line" }, project.handover?.runningCosts || "");
    const liveNote = textarea({ placeholder: "Optional note for the client" }, project.handover?.note || "");
    const reviewHint = el("p", { class: "muted small" });
    if (!project.handover) {
      journey("defaults", { projectId: project.id })
        .then((defaults) => {
          if (!ownership.value) ownership.value = defaults.ownership;
          if (!costs.value) costs.value = defaults.runningCosts;
          reviewHint.textContent = defaults.reviewUrlSet
            ? ""
            : "GOOGLE_REVIEW_URL isn’t set, so the 7-day check-in will ask the client to reply for the review link.";
        })
        .catch(() => {});
    }

    const notes = textarea({ id: "project-notes", maxlength: "5000", rows: "4", placeholder: "Private notes about this project" }, project.notes || "");
    const saved = el("span", { class: "muted small", role: "status" });

    $("#drawer-body").replaceChildren(
      contact,
      facts,
      el(
        "details",
        { class: "block", open: project.onboarding_submitted_at && !project.draft_sent_at ? true : null },
        el("summary", { text: project.onboarding_submitted_at ? "Onboarding answers" : "Onboarding answers (not sent yet)" }),
        answerRows.length ? el("dl", { class: "facts" }, ...answerRows) : el("p", { class: "muted", text: "The client hasn’t sent the form yet." }),
        el("div", { class: "row" }, loadFiles),
        fileList,
      ),
      project.stage !== "cancelled" &&
        el(
          "details",
          { class: "block", open: project.stage === "details_received" ? true : null },
          el("summary", { text: project.draft_sent_at ? "Send the draft again" : "Send the draft for review" }),
          labelled("draft-url", "Draft link", draftUrl),
          labelled("draft-note", "Note", draftNote),
          el("p", { class: "muted small", text: "We open the link first and warn you if it doesn’t load or asks for a login." }),
          sendButton(
            "Email the draft",
            (extra = {}) => journey("draft", { projectId: project.id, draftUrl: draftUrl.value, note: draftNote.value, ...extra }),
          ),
        ),
      project.stage !== "cancelled" &&
        el(
          "details",
          { class: "block", open: project.stage === "draft_ready" ? true : null },
          el("summary", { text: project.live_sent_at ? "Send the handover again" : "Go live and send the handover" }),
          labelled("live-url", "Live address", liveUrl),
          labelled("live-domain", "Domain", domain),
          labelled("live-access", "Logins and access", access, "Never paste passwords here: the email isn’t the place for them."),
          labelled("live-ownership", "What they own", ownership),
          labelled("live-costs", "Running costs", costs, "Check these before sending. One per line."),
          labelled("live-note", "Note", liveNote),
          reviewHint,
          sendButton(
            "Mark live and email the handover",
            (extra = {}) =>
              journey("live", {
                ...extra,
                projectId: project.id,
                liveUrl: liveUrl.value,
                domain: domain.value,
                access: access.value,
                ownership: ownership.value,
                runningCosts: costs.value,
                note: liveNote.value,
              }),
            project.live_sent_at ? null : "Mark this project live and email the handover now? The 7-day check-in follows automatically.",
          ),
        ),
      el(
        "details",
        { class: "block" },
        el("summary", { text: "Emails" }),
        emails,
        project.stage !== "cancelled" &&
          sendButton("Resend the welcome email", () => journey("resend", { projectId: project.id }), "Send the welcome email (with the form link) again?"),
      ),
      el(
        "section",
        { class: "block" },
        el("label", { for: "project-notes", text: "Notes" }),
        notes,
        el(
          "div",
          { class: "row" },
          el("button", {
            class: "a-btn",
            type: "button",
            text: "Save notes",
            onclick: async () => {
              saved.textContent = "Saving…";
              const { error } = await db.from("client_projects").update({ notes: notes.value }).eq("id", project.id);
              if (error) {
                saved.textContent = "";
                return toast("Couldn’t save your notes.", "error");
              }
              project.notes = notes.value;
              saved.textContent = "Saved";
            },
          }),
          saved,
        ),
      ),
    );
  }

  // ── Lead drawer ─────────────────────────────────────────────────────────
  const drawer = $("#drawer");
  const backdrop = $("#drawer-backdrop");

  function field(label, value) {
    return el(
      "div",
      { class: "field-row" },
      el("dt", { text: label }),
      el("dd", {}, value || "—"),
    );
  }

  function renderDrawer() {
    if (state.openKind === "project") return renderProjectDrawer();
    const lead = state.leads.get(state.openId);
    if (!lead) return closeDrawer();
    const details = lead.details || {};
    const tel = telUrl(lead.phone);
    $("#drawer-kicker").replaceChildren(
      sourceBadge(lead.source),
      el("span", { text: ` ${dateTime.format(new Date(lead.created_at))}` }),
    );
    $("#drawer-title").textContent = lead.name;

    const actions = el(
      "div",
      { class: "actions" },
      tel && el("a", { class: "a-btn primary", href: tel, text: "Call" }),
      tel &&
        el("a", {
          class: "a-btn",
          href: `https://wa.me/${lead.phone.slice(1)}`,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "WhatsApp",
        }),
      lead.email &&
        el("a", {
          class: "a-btn",
          href: `mailto:${lead.email}`,
          text: "Email",
        }),
    );

    const facts = el(
      "dl",
      { class: "facts" },
      field("Email", lead.email),
      field("Phone", phoneLabel(lead.phone)),
      field("Business", lead.business_name),
      field("Service needed", lead.service),
      lead.booked_start &&
        field("Booked call", dateTime.format(new Date(lead.booked_start))),
      details.page && field("Sent from", details.page),
    );

    const links = el(
      "div",
      { class: "actions" },
      safeUrl(details.meetLink) &&
        el("a", {
          class: "a-btn",
          href: details.meetLink,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Join Meet",
        }),
      safeUrl(details.calendarLink) &&
        el("a", {
          class: "a-btn",
          href: details.calendarLink,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Calendar event",
        }),
      safeUrl(details.recordingUrl) &&
        el("a", {
          class: "a-btn",
          href: details.recordingUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Call recording",
        }),
    );

    const conversation = el(
      "div",
      {},
      details.summary &&
        el(
          "section",
          { class: "block" },
          el("h3", { text: "Summary" }),
          el("p", { class: "prewrap", text: details.summary }),
        ),
      details.transcript &&
        el(
          "details",
          { class: "block" },
          el("summary", { text: "Transcript" }),
          el("p", { class: "prewrap transcript", text: details.transcript }),
        ),
      details.durationSeconds != null &&
        el("p", {
          class: "muted small",
          text: `Call length: ${Math.floor(details.durationSeconds / 60)}m ${details.durationSeconds % 60}s`,
        }),
    );

    const notes = el("textarea", {
      id: "lead-notes",
      maxlength: "5000",
      rows: "5",
      placeholder: "Private notes about this lead",
    });
    notes.value = lead.notes || "";
    const saved = el("span", { class: "muted small", role: "status" });
    const saveNotes = el("button", {
      class: "a-btn",
      type: "button",
      text: "Save notes",
      onclick: async () => {
        saved.textContent = "Saving…";
        const ok = await update(
          lead.id,
          { notes: notes.value },
          "Couldn’t save your notes.",
        );
        saved.textContent = ok ? "Saved" : "";
      },
    });

    $("#drawer-body").replaceChildren(
      actions,
      el(
        "div",
        { class: "block status-block" },
        el("label", { for: "drawer-status", text: "Status" }),
        (() => {
          const select = statusSelect(lead, "status-select large");
          select.id = "drawer-status";
          return select;
        })(),
      ),
      facts,
      links.childElementCount ? links : "",
      conversation,
      el(
        "section",
        { class: "block" },
        el("label", { for: "lead-notes", text: "Notes" }),
        notes,
        el("div", { class: "row" }, saveNotes, saved),
      ),
      el("button", {
        class: "a-btn danger",
        type: "button",
        text: "Delete lead",
        onclick: () => remove(lead.id),
      }),
    );
  }

  function openDrawer(id, from, kind = "lead") {
    state.openId = id;
    state.openKind = kind;
    state.returnFocus = from || document.activeElement;
    renderDrawer();
    drawer.hidden = false;
    backdrop.hidden = false;
    document.body.classList.add("drawer-open");
    $("#drawer-close").focus();
  }

  function closeDrawer() {
    if (drawer.hidden) return;
    state.openId = null;
    drawer.hidden = true;
    backdrop.hidden = true;
    document.body.classList.remove("drawer-open");
    const target = state.returnFocus?.dataset?.id
      ? document.querySelector(`[data-id="${state.returnFocus.dataset.id}"]`)
      : state.returnFocus;
    target?.focus?.();
  }

  $("#drawer-close").addEventListener("click", closeDrawer);
  backdrop.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.hidden) closeDrawer();
    // Keep keyboard focus inside the open drawer.
    if (event.key === "Tab" && !drawer.hidden) {
      const focusable = [
        ...drawer.querySelectorAll(
          "a[href], button, select, textarea, input, summary",
        ),
      ].filter((n) => !n.disabled);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // ── CSV export ──────────────────────────────────────────────────────────
  // Cells that a spreadsheet would run as a formula are prefixed with an apostrophe.
  const cell = (value) => {
    let text = value == null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  $("#export").addEventListener("click", () => {
    const header = [
      "Received",
      "Name",
      "Email",
      "Phone",
      "Business",
      "Service",
      "Source",
      "Status",
      "Booked call",
      "Notes",
    ];
    const lines = visible().map((lead) =>
      [
        lead.created_at,
        lead.name,
        lead.email,
        lead.phone,
        lead.business_name,
        lead.service,
        SOURCES[lead.source] || lead.source,
        STATUSES[lead.status] || lead.status,
        lead.booked_start,
        lead.notes,
      ]
        .map(cell)
        .join(","),
    );
    const blob = new Blob(
      [`﻿${[header.map(cell).join(","), ...lines].join("\r\n")}`],
      { type: "text/csv;charset=utf-8" },
    );
    const link = el("a", {
      href: URL.createObjectURL(blob),
      download: `veltra-leads-${new Date().toISOString().slice(0, 10)}.csv`,
    });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  // ── Boot ────────────────────────────────────────────────────────────────
  db.auth.getSession().then(({ data }) => {
    if (isAdmin(data.session)) start();
    else showLogin();
  });
})();
