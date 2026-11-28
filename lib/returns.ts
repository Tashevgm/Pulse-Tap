export const returnsEmail = "info@pulse-tap.com";
export const returnsAddress = ["PulseTap Returns", "29 Ingestre Road", "Stafford", "ST17 4DJ", "United Kingdom"];
export const changeOfMindPostage = "If you change your mind, you pay the return postage.";
export const faultyItemPostage = "If your item is faulty, damaged on arrival or incorrect, we cover return postage. Contact us before sending it back.";
export const returnStatuses = {
  new: "New request", reviewing: "Under review", awaiting_return: "Awaiting your return",
  received: "Return received", refunded: "Refund confirmed", replaced: "Replacement arranged", closed: "Closed"
} as const;
export type ReturnStatus = keyof typeof returnStatuses;
export function isMissingReturnsSetup(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && (error.code === "PGRST205" || error.code === "PGRST202"));
}
export const returnReasons = {
  return: "Return or cancel an order",
  faulty: "Faulty or damaged product",
  incorrect: "Wrong product received",
  other: "Another order issue"
} as const;

export type ReturnRequest = {
  requestId: string;
  name: string;
  email: string;
  orderReference: string;
  items: string;
  reason: keyof typeof returnReasons;
  message: string;
};

export function parseReturnRequest(input: unknown): ReturnRequest {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Please check your request details.");
  const data = input as Record<string, unknown>;
  if (data.website) throw new Error("Your request could not be sent. Please email info@pulse-tap.com instead.");
  function field(key: string, max: number, required = false) {
    const value = data[key] === undefined ? "" : data[key];
    if (typeof value !== "string" || value.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) {
      throw new Error("Please check your request details and keep your message within the stated limits.");
    }
    const clean = value.trim();
    if (required && !clean) throw new Error("Please add your name, email address and the items you want to return.");
    return clean;
  }
  const requestId = field("requestId", 36, true);
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId)) {
    throw new Error("Please refresh the page and try again.");
  }
  const name = field("name", 120, true);
  const email = field("email", 254, true).toLowerCase();
  if (!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email)) throw new Error("Please enter a valid email address.");
  const reason = field("reason", 20);
  if (!Object.hasOwn(returnReasons, reason)) throw new Error("Please choose how we can help.");
  const orderReference = field("orderReference", 120);
  if (/[\r\n]/.test(name + orderReference)) throw new Error("Please keep your name and order reference on one line.");
  return { requestId: requestId.toLowerCase(), name, email, orderReference, reason: reason as ReturnRequest["reason"], items: field("items", 1000, true), message: field("message", 2000) };
}

export function returnReference(requestId: string) {
  return `PT-RET-${requestId.replaceAll("-", "").slice(0, 12).toUpperCase()}`;
}

export function returnReceiptText(request: ReturnRequest, reference: string) {
  return [
    "PulseTap return request", `Reference: ${reference}`, `Name: ${request.name}`, `Email: ${request.email}`,
    `Order reference: ${request.orderReference || "Not provided"}`, `Request: ${returnReasons[request.reason]}`,
    `Items: ${request.items}`, request.message ? `Message: ${request.message}` : "",
    "", "This confirms your return request. A refund or replacement has not yet been approved or processed.",
    "", "Return address:", ...returnsAddress, "", `Contact: ${returnsEmail}`
  ].filter(line => line !== "").join("\n");
}
