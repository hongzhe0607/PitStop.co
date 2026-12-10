(() => {
  const STATUS_LABELS = {
    pending: "Pending",
    confirmed: "Confirmed",
    shipped: "Shipped",
    completed: "Completed",
    cancelled: "Cancelled",
  };
  const ACTION_LABELS = {
    confirmed: "Confirm order",
    shipped: "Mark shipped",
    completed: "Mark completed",
    cancelled: "Cancel order",
  };
  const COURIER_OPTIONS = [
    ["", "Choose courier"],
    ["jnt", "J&T Express"],
    ["poslaju", "Pos Laju"],
    ["ninjavan", "Ninja Van"],
    ["dhl", "DHL eCommerce"],
    ["other", "Other"],
  ];
  const priceFormat = new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" });
  const dateFormat = new Intl.DateTimeFormat("en-MY", { dateStyle: "medium", timeStyle: "short" });

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatPrice(value) {
    return priceFormat.format(value);
  }

  function formatDate(value) {
    return dateFormat.format(new Date(value));
  }

  function statusBadge(status) {
    return element("span", `order-status status-${status}`, STATUS_LABELS[status] || status);
  }

  // Malaysian numbers are usually typed as 012-345 6789; WhatsApp needs 60123456789.
  function whatsappNumber(phone) {
    const digits = phone.split("").filter((character) => character >= "0" && character <= "9").join("");
    if (digits.startsWith("0")) return `6${digits}`;
    return digits;
  }

  function contactLinks(order) {
    const links = element("span", "order-contact");
    const number = whatsappNumber(order.phone);
    const items = order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ");
    const whatsapp = element("a", "order-contact-whatsapp", "WhatsApp");
    // Once shipped with a tracking number, the message tells them how to track it.
    const message = order.trackingNumber
      ? `Hi ${order.name}, your PitStop.co order #${order.id} is on its way with ${order.courierName}. Tracking number: ${order.trackingNumber}${order.trackingUrl ? `\nTrack it here: ${order.trackingUrl}` : ""}`
      : `Hi ${order.name}, this is PitStop.co about your order #${order.id} (${items}, total ${formatPrice(order.total)}).`;
    whatsapp.href = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
    whatsapp.target = "_blank";
    whatsapp.rel = "noopener noreferrer";
    const call = element("a", "order-contact-call", "Call");
    call.href = `tel:${order.phone.replace(/[^0-9+]/g, "")}`;
    links.append(whatsapp, call);
    return links;
  }

  function renderOrder(order, options = {}) {
    const card = element("article", "order-card");
    const heading = element("div", "order-card-heading");
    const title = element("div");
    title.append(element("h3", "", `Order #${order.id}`), element("p", "order-date", formatDate(order.createdAt)));
    heading.append(title, statusBadge(order.status));
    card.append(heading);

    const items = element("ul", "order-items");
    order.items.forEach((item) => {
      const row = element("li");
      row.append(
        element("span", "", `${item.name} × ${item.quantity}`),
        element("span", "", formatPrice(item.price * item.quantity)),
      );
      items.append(row);
    });
    // Orders from before shipping fees existed have no region; show just their total.
    if (order.region) {
      const ship = element("li", "order-shipping");
      ship.append(
        element("span", "", `Shipping (${order.region === "east" ? "East" : "West"} Malaysia)`),
        element("span", "", order.shippingFee ? formatPrice(order.shippingFee) : "Free"),
      );
      items.append(ship);
    }
    const total = element("li", "order-total");
    total.append(element("span", "", "Total"), element("strong", "", formatPrice(order.total)));
    items.append(total);
    card.append(items);
    if (order.trackingNumber) card.append(trackingBox(order));

    if (options.admin) {
      const customer = element("dl", "order-customer");
      [
        ["Customer", order.name],
        ["Email", order.email || "Account removed"],
        ["Phone", order.phone],
        ["Ship to", order.address],
        ["Note", order.note],
      ].forEach(([label, value]) => {
        if (!value) return;
        const detail = element("dd", "", value);
        if (label === "Phone") detail.append(contactLinks(order));
        customer.append(element("dt", "", label), detail);
      });
      card.append(customer);
      // Shipping a confirmed order: courier and tracking number (optional).
      if (order.nextStatuses.includes("shipped")) card.append(trackingForm(order, false));
      if (["shipped", "completed"].includes(order.status)) {
        const edit = element("button", "dash-link", order.trackingNumber ? "Edit tracking" : "Add tracking number");
        edit.type = "button";
        edit.dataset.editTracking = order.id;
        card.append(edit, trackingForm(order, true));
      }
      if (order.nextStatuses.length) {
        const actions = element("div", "admin-row-actions");
        order.nextStatuses.forEach((status) => {
          const button = element("button", status === "cancelled" ? "secondary-button" : "primary-link account-submit", ACTION_LABELS[status]);
          button.type = "button";
          button.dataset.orderId = order.id;
          button.dataset.status = status;
          actions.append(button);
        });
        card.append(actions);
      }
    } else if (order.status === "pending") {
      const actions = element("div", "order-customer-actions");
      const cancel = element("button", "secondary-button", "Cancel order");
      cancel.type = "button";
      cancel.dataset.cancelOrder = order.id;
      actions.append(cancel, element("p", "order-cancel-hint", "You can cancel until the shop confirms your order."));
      card.append(actions);
    }
    return card;
  }

  function trackingBox(order) {
    const box = element("div", "tracking-box");
    const text = element("p", "tracking-text");
    text.append(element("span", "", `Shipped with ${order.courierName}`), element("strong", "", order.trackingNumber));
    const copy = element("button", "secondary-button", "Copy number");
    copy.type = "button";
    copy.dataset.copy = order.trackingNumber;
    box.append(text, copy);
    if (order.trackingUrl) {
      const track = element("a", "primary-link", "Track parcel");
      track.href = order.trackingUrl;
      track.target = "_blank";
      track.rel = "noopener noreferrer";
      box.append(track);
      box.append(element("small", "tracking-hint", "Copy the number, then paste it on the courier's page."));
    }
    return box;
  }

  function trackingForm(order, editing) {
    const formBox = element("div", "tracking-form");
    formBox.dataset.trackingFor = order.id;
    formBox.hidden = editing;
    const courier = element("select");
    courier.name = "courier";
    courier.setAttribute("aria-label", `Courier for order #${order.id}`);
    COURIER_OPTIONS.forEach(([value, label]) => {
      const option = element("option", "", label);
      option.value = value;
      courier.append(option);
    });
    courier.value = order.courier || "";
    const number = element("input");
    number.name = "trackingNumber";
    number.placeholder = "Tracking number";
    number.maxLength = 40;
    number.autocomplete = "off";
    number.value = order.trackingNumber || "";
    number.setAttribute("aria-label", `Tracking number for order #${order.id}`);
    formBox.append(courier, number);
    if (editing) {
      const save = element("button", "primary-link account-submit", "Save tracking");
      save.type = "button";
      save.dataset.saveTracking = order.id;
      formBox.append(save);
    } else {
      formBox.append(element("small", "tracking-hint", "Optional. Fill in before you click Mark shipped, and the customer can track it."));
    }
    return formBox;
  }

  // Copy buttons anywhere on the page.
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy]");
    if (!button) return;
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = "Copied ✓";
    } catch {
      window.prompt("Copy this tracking number:", button.dataset.copy);
    }
  });

  window.PitstopOrders = { STATUS_LABELS, element, formatPrice, formatDate, statusBadge, renderOrder };
})();
