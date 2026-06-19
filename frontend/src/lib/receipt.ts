import type { Payment } from "@/types/activity";
import { parseDateOnly } from "@/lib/utils";

interface ReceiptInfo {
  gymName?: string | null;
  clientName: string;
  clientDoc?: string;
}

const METHOD_LABELS: Record<string, string> = {
  cash: "Efectivo",
  card: "Tarjeta",
  transfer: "Transferencia",
  yape: "Yape",
  plin: "Plin",
  other: "Otro",
};

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// membership_end_date es una fecha sin hora: parsearla con `new Date(iso)` la
// trata como medianoche UTC y la muestra un día antes en Lima (UTC-5).
function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return parseDateOnly(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Abre una ventana con el recibo listo para imprimir. Desde el diálogo de
 * impresión el usuario puede elegir "Guardar como PDF". No requiere librerías.
 */
export function downloadReceipt(payment: Payment, info: ReceiptInfo): void {
  const receiptNo = payment.id.slice(0, 8).toUpperCase();
  const gym = escapeHtml(info.gymName || "GymFlow");
  const method = METHOD_LABELS[payment.method] ?? payment.method;
  const amount = `${payment.currency} ${Number(payment.amount).toFixed(2)}`;

  const rows: [string, string][] = [
    ["Cliente", escapeHtml(info.clientName)],
  ];
  if (info.clientDoc) rows.push(["Documento", escapeHtml(info.clientDoc)]);
  rows.push(["Plan", escapeHtml(payment.plan_name ?? "—")]);
  rows.push(["Método de pago", escapeHtml(method)]);
  if (payment.reference) rows.push(["Referencia", escapeHtml(payment.reference)]);
  if (payment.membership_end_date)
    rows.push(["Membresía vence", fmtDate(payment.membership_end_date)]);

  const rowsHtml = rows
    .map(
      ([k, v]) =>
        `<tr><td class="k">${k}</td><td class="v">${v}</td></tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Recibo ${receiptNo}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, "Segoe UI", Roboto, sans-serif; color: #1e293b; padding: 40px; }
  .receipt { max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
  .head { background: #0f172a; color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: flex-start; }
  .head h1 { font-size: 20px; font-weight: 700; }
  .head .sub { font-size: 12px; color: #94a3b8; margin-top: 2px; }
  .head .tag { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #cbd5e1; }
  .head .no { font-size: 13px; font-weight: 600; margin-top: 4px; }
  .amount { padding: 24px 28px; border-bottom: 1px dashed #e2e8f0; }
  .amount .label { font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: .06em; }
  .amount .value { font-size: 34px; font-weight: 800; color: #0f172a; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 10px 28px; font-size: 14px; border-bottom: 1px solid #f1f5f9; }
  td.k { color: #64748b; width: 45%; }
  td.v { text-align: right; font-weight: 600; color: #1e293b; }
  .foot { padding: 20px 28px; text-align: center; color: #94a3b8; font-size: 12px; }
  .paid { display: inline-block; margin-top: 6px; padding: 4px 12px; background: #dcfce7; color: #15803d; border-radius: 999px; font-size: 12px; font-weight: 700; }
  @media print { body { padding: 0; } .receipt { border: none; } }
</style>
</head>
<body>
  <div class="receipt">
    <div class="head">
      <div>
        <h1>${gym}</h1>
        <div class="sub">Comprobante de pago</div>
      </div>
      <div style="text-align:right">
        <div class="tag">Recibo N°</div>
        <div class="no">${receiptNo}</div>
      </div>
    </div>
    <div class="amount">
      <div class="label">Monto pagado</div>
      <div class="value">${amount}</div>
      <span class="paid">PAGADO</span>
    </div>
    <table>
      ${rowsHtml}
      <tr><td class="k">Fecha</td><td class="v">${fmtDateTime(payment.created_at)}</td></tr>
    </table>
    <div class="foot">
      Gracias por tu pago.<br/>
      Este comprobante fue generado por GymFlow.
    </div>
  </div>
  <script>
    window.onload = function () {
      window.print();
    };
  </script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=640,height=800");
  if (!win) {
    alert("Permite las ventanas emergentes para descargar el recibo.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
