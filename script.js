const SETTINGS_STORAGE_KEY = "hypeFestAdminSettings";
const ORDERS_STORAGE_KEY = "hypeFestAdminOrders";
const TICKETS_STORAGE_KEY = "hypeFestIssuedTickets";
const DEFAULT_SETTINGS = {
  eventName: "HYPE FEST",
  eventDate: "2026-10-17T21:00",
  eventDateLabel: "17 de outubro de 2026 • São Paulo",
  locationName: "ESPAÇO ALTERNATIVO",
  heroTitle: "A festa à fantasia de Halloween que vai tomar a madrugada.",
  heroDescription:
    "Garanta seu ingresso para uma noite com DJ, concurso de fantasia, bar temático, experiências imersivas e uma decoração sombria feita para fotos incríveis.",
  pixReceiverName: "HYPE FEST",
  pixDescription: "Ingresso HYPE FEST",
  tickets: {
    Pista: { name: "Pista", price: 60, enabled: true },
    VIP: { name: "VIP", price: 120, enabled: true },
  },
};

const daysEl = document.getElementById("days");
const hoursEl = document.getElementById("hours");
const minutesEl = document.getElementById("minutes");

const modal = document.getElementById("purchaseModal");
const selectedTicket = document.getElementById("selectedTicket");
const closeModal = document.getElementById("closeModal");
const ticketButtons = document.querySelectorAll(".ticket-button");
const buyerForm = document.getElementById("buyerForm");
const summaryTicket = document.getElementById("summaryTicket");
const summaryPrice = document.getElementById("summaryPrice");
const summaryStatus = document.getElementById("summaryStatus");
const pixCode = document.getElementById("pixCode");
const pixFeedback = document.getElementById("pixFeedback");
const pixQrCode = document.getElementById("pixQrCode");
const copyPixButton = document.getElementById("copyPixButton");
const simulatePaymentButton = document.getElementById("simulatePaymentButton");
const paymentSection = document.getElementById("pagamento");
const issuedTicketSection = document.getElementById("ingressoEmitido");
const ticketQrCode = document.getElementById("ticketQrCode");
const ticketCodeLabel = document.getElementById("ticketCodeLabel");
const ticketBuyerLabel = document.getElementById("ticketBuyerLabel");
const ticketValidationStatus = document.getElementById("ticketValidationStatus");
const ticketPayload = document.getElementById("ticketPayload");
const ticketFeedback = document.getElementById("ticketFeedback");
const copyTicketButton = document.getElementById("copyTicketButton");

const brandNameEl = document.getElementById("brandName");
const floatingEventNameEl = document.getElementById("floatingEventName");
const footerBrandNameEl = document.getElementById("footerBrandName");
const eventDateLabelEl = document.getElementById("eventDateLabel");
const heroMainTitleEl = document.getElementById("heroMainTitle");
const heroDescriptionEl = document.getElementById("heroDescription");
const eventLocationNameEl = document.getElementById("eventLocationName");
const ticketHeadingElements = document.querySelectorAll("[data-ticket-heading]");
const ticketTagElements = document.querySelectorAll("[data-ticket-tag]");

const pixConfig = {
  chave: "pix@hypefest.com.br",
  nome: "HYPE FEST",
  cidade: "SAO PAULO",
  descricao: "Ingresso HYPE FEST",
};

let settings = loadSettings();
let eventDate = new Date(settings.eventDate);
let selectedOrder = {
  ticketKey: "VIP",
  ticketLabel: "VIP",
  price: 120,
  buyer: null,
  paid: false,
  orderId: null,
  ticketId: null,
  ticketPayload: "",
};

function loadSettings() {
  const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
  if (!raw) {
    return structuredClone(DEFAULT_SETTINGS);
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SETTINGS),
      ...parsed,
      tickets: {
        Pista: {
          ...structuredClone(DEFAULT_SETTINGS.tickets.Pista),
          ...(parsed.tickets?.Pista || {}),
        },
        VIP: {
          ...structuredClone(DEFAULT_SETTINGS.tickets.VIP),
          ...(parsed.tickets?.VIP || {}),
        },
      },
    };
  } catch (error) {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function getTicketDisplayName(ticketKey) {
  return settings.tickets[ticketKey]?.name || ticketKey;
}

function loadOrders() {
  const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw);
  } catch (error) {
    return [];
  }
}

function saveOrders(orders) {
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
}

function loadTickets() {
  const raw = localStorage.getItem(TICKETS_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw);
  } catch (error) {
    return [];
  }
}

function saveTickets(tickets) {
  localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(tickets));
}

function generateTicketCode() {
  const seed = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `HF-${seed}`;
}

function onlyAsciiUpper(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .toUpperCase()
    .trim();
}

function emvField(id, value) {
  const size = String(value.length).padStart(2, "0");
  return `${id}${size}${value}`;
}

function crc16(payload) {
  let crc = 0xffff;

  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;

    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function buildPixPayload({ amount, description, txid }) {
  const merchantAccount =
    emvField("00", "BR.GOV.BCB.PIX") +
    emvField("01", pixConfig.chave) +
    emvField("02", description);

  const additionalData = emvField("05", txid);

  const payload =
    emvField("00", "01") +
    emvField("26", merchantAccount) +
    emvField("52", "0000") +
    emvField("53", "986") +
    emvField("54", amount.toFixed(2)) +
    emvField("58", "BR") +
    emvField("59", onlyAsciiUpper(pixConfig.nome).slice(0, 25)) +
    emvField("60", onlyAsciiUpper(pixConfig.cidade).slice(0, 15)) +
    emvField("62", additionalData) +
    "6304";

  return `${payload}${crc16(payload)}`;
}

function renderQrCode(payload) {
  pixQrCode.innerHTML = "";
  new QRCode(pixQrCode, {
    text: payload,
    width: 196,
    height: 196,
    colorDark: "#111111",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.M,
  });
}

function renderTicketQrCode(payload) {
  ticketQrCode.innerHTML = "";
  new QRCode(ticketQrCode, {
    text: payload,
    width: 196,
    height: 196,
    colorDark: "#111111",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.M,
  });
}

function applySiteSettings() {
  document.title = settings.eventName;
  brandNameEl.textContent = settings.eventName;
  floatingEventNameEl.textContent = settings.eventName;
  footerBrandNameEl.textContent = settings.eventName;
  eventDateLabelEl.textContent = settings.eventDateLabel;
  heroMainTitleEl.textContent = settings.heroTitle;
  heroDescriptionEl.textContent = settings.heroDescription;
  eventLocationNameEl.textContent = settings.locationName;

  pixConfig.nome = settings.pixReceiverName || settings.eventName;
  pixConfig.descricao = settings.pixDescription || `Ingresso ${settings.eventName}`;
  eventDate = new Date(settings.eventDate);

  ticketButtons.forEach((button) => {
    const ticketKey = button.dataset.ticket;
    const ticketSettings = settings.tickets[ticketKey];
    const card = button.closest(".ticket-card");
    const priceLabel = card.querySelector("[data-price-label]");
    const headingLabel = card.querySelector("[data-ticket-heading]");
    const tagLabel = card.querySelector("[data-ticket-tag]");

    if (!ticketSettings || ticketSettings.enabled === false) {
      card.style.display = "none";
      return;
    }

    card.style.display = "";
    button.dataset.price = String(ticketSettings.price);
    if (headingLabel) {
      headingLabel.textContent = ticketSettings.name;
    }
    if (tagLabel) {
      tagLabel.textContent = ticketSettings.name;
    }
    if (priceLabel) {
      priceLabel.textContent = formatCurrency(ticketSettings.price);
    }
  });
}

function syncDefaultOrder() {
  const firstVisibleButton = [...ticketButtons].find(
    (button) => button.closest(".ticket-card").style.display !== "none",
  );

  if (!firstVisibleButton) {
    return;
  }

  selectedOrder = {
    ticketKey: firstVisibleButton.dataset.ticket,
    ticketLabel: getTicketDisplayName(firstVisibleButton.dataset.ticket),
    price: Number(firstVisibleButton.dataset.price),
    buyer: null,
    paid: false,
    orderId: null,
    ticketId: null,
    ticketPayload: "",
  };
}

function updateCountdown() {
  const now = new Date();
  const diff = eventDate - now;

  if (diff <= 0) {
    daysEl.textContent = "00";
    hoursEl.textContent = "00";
    minutesEl.textContent = "00";
    return;
  }

  const totalMinutes = Math.floor(diff / (1000 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  daysEl.textContent = String(days).padStart(2, "0");
  hoursEl.textContent = String(hours).padStart(2, "0");
  minutesEl.textContent = String(minutes).padStart(2, "0");
}

function updatePaymentUI() {
  summaryTicket.textContent = selectedOrder.ticketLabel;
  summaryPrice.textContent = formatCurrency(selectedOrder.price);
  summaryStatus.textContent = selectedOrder.paid ? "Pagamento confirmado" : "Aguardando pagamento";
  summaryStatus.className = selectedOrder.paid ? "status-paid" : "status-waiting";

  const txid = `HYPE${selectedOrder.ticketKey.slice(0, 3).toUpperCase()}2026`;
  const payload = buildPixPayload({
    amount: selectedOrder.price,
    description: `${pixConfig.descricao} ${selectedOrder.ticketLabel}`.slice(0, 35),
    txid,
  });

  pixCode.value = payload;
  renderQrCode(payload);

  if (selectedOrder.paid) {
    pixFeedback.textContent = "Pagamento marcado como confirmado. Agora você pode emitir o ingresso e enviar a confirmação.";
  } else if (selectedOrder.buyer?.name) {
    pixFeedback.textContent = `QR Code gerado para ${selectedOrder.buyer.name}. O valor foi atualizado para ${formatCurrency(selectedOrder.price)}.`;
  } else {
    pixFeedback.textContent = "Código gerado para o ingresso selecionado.";
  }
}

function updateIssuedTicketUI() {
  if (!selectedOrder.ticketId || !selectedOrder.ticketPayload) {
    issuedTicketSection.classList.add("hidden");
    return;
  }

  const tickets = loadTickets();
  const currentTicket = tickets.find((ticket) => ticket.id === selectedOrder.ticketId);
  const wasValidated = currentTicket?.validated;

  issuedTicketSection.classList.remove("hidden");
  ticketCodeLabel.textContent = selectedOrder.ticketId;
  ticketBuyerLabel.textContent = selectedOrder.buyer?.name || "-";
  ticketValidationStatus.textContent = wasValidated ? "Já validado" : "Aguardando validação";
  ticketPayload.value = selectedOrder.ticketPayload;
  ticketFeedback.textContent = wasValidated
    ? "Este ingresso já foi usado na entrada."
    : "Use este QR code no validador para liberar a entrada.";
  renderTicketQrCode(selectedOrder.ticketPayload);
}

function issueTicketForPaidOrder() {
  const now = new Date().toISOString();
  const orderId = crypto.randomUUID();
  const ticketId = generateTicketCode();
  const payload = `HYPEFEST|${ticketId}`;

  const order = {
    id: orderId,
    customer: selectedOrder.buyer.name,
    email: selectedOrder.buyer.email,
    ticketKey: selectedOrder.ticketKey,
    ticket: selectedOrder.ticketLabel,
    price: selectedOrder.price,
    status: "pago",
    createdAt: now,
    ticketCode: ticketId,
    validated: false,
  };

  const issuedTicket = {
    id: ticketId,
    orderId,
    payload,
    eventName: settings.eventName,
    eventDateLabel: settings.eventDateLabel,
    customer: selectedOrder.buyer.name,
    email: selectedOrder.buyer.email,
    ticketKey: selectedOrder.ticketKey,
    ticket: selectedOrder.ticketLabel,
    price: selectedOrder.price,
    createdAt: now,
    validated: false,
    validatedAt: null,
  };

  const orders = loadOrders();
  orders.unshift(order);
  saveOrders(orders);

  const tickets = loadTickets();
  tickets.unshift(issuedTicket);
  saveTickets(tickets);

  selectedOrder.paid = true;
  selectedOrder.orderId = orderId;
  selectedOrder.ticketId = ticketId;
  selectedOrder.ticketPayload = payload;
}

ticketButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedOrder.ticketKey = button.dataset.ticket;
    selectedOrder.ticketLabel = getTicketDisplayName(button.dataset.ticket);
    selectedOrder.price = Number(button.dataset.price);
    selectedOrder.paid = false;
    selectedOrder.orderId = null;
    selectedOrder.ticketId = null;
    selectedOrder.ticketPayload = "";
    selectedTicket.textContent = `Você selecionou: ${selectedOrder.ticketLabel} - ${formatCurrency(selectedOrder.price)}`;
    updatePaymentUI();
    updateIssuedTicketUI();
    modal.showModal();
  });
});

buyerForm.addEventListener("submit", (event) => {
  event.preventDefault();

  selectedOrder.buyer = {
    name: document.getElementById("buyerName").value.trim(),
    email: document.getElementById("buyerEmail").value.trim(),
    phone: document.getElementById("buyerPhone").value.trim(),
  };

  selectedOrder.paid = false;
  selectedOrder.orderId = null;
  selectedOrder.ticketId = null;
  selectedOrder.ticketPayload = "";
  updatePaymentUI();
  updateIssuedTicketUI();
  modal.close();
  paymentSection.scrollIntoView({ behavior: "smooth", block: "start" });
});

closeModal.addEventListener("click", (event) => {
  event.preventDefault();
  modal.close();
});

copyPixButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(pixCode.value);
    pixFeedback.textContent = "Código Pix copiado com sucesso.";
  } catch (error) {
    pixFeedback.textContent = "Não foi possível copiar automaticamente. Copie manualmente o código exibido.";
  }
});

simulatePaymentButton.addEventListener("click", () => {
  if (!selectedOrder.buyer?.name) {
    pixFeedback.textContent = "Preencha os dados do comprador antes de confirmar o pagamento.";
    modal.showModal();
    return;
  }

  if (!selectedOrder.ticketId) {
    issueTicketForPaidOrder();
  } else {
    selectedOrder.paid = true;
  }

  updatePaymentUI();
  updateIssuedTicketUI();
  issuedTicketSection.scrollIntoView({ behavior: "smooth", block: "start" });
});

copyTicketButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(ticketPayload.value);
    ticketFeedback.textContent = "Conteúdo do QR do ingresso copiado com sucesso.";
  } catch (error) {
    ticketFeedback.textContent = "Não foi possível copiar automaticamente. Copie manualmente o conteúdo exibido.";
  }
});

modal.addEventListener("click", (event) => {
  const bounds = modal.querySelector(".modal-card").getBoundingClientRect();
  const isInside =
    event.clientX >= bounds.left &&
    event.clientX <= bounds.right &&
    event.clientY >= bounds.top &&
    event.clientY <= bounds.bottom;

  if (!isInside) {
    modal.close();
  }
});

window.addEventListener("storage", (event) => {
  if (event.key === SETTINGS_STORAGE_KEY) {
    settings = loadSettings();
    applySiteSettings();
    syncDefaultOrder();
    updateCountdown();
    updatePaymentUI();
    updateIssuedTicketUI();
  }
});

applySiteSettings();
syncDefaultOrder();
updateCountdown();
setInterval(updateCountdown, 1000 * 30);
updatePaymentUI();
updateIssuedTicketUI();
