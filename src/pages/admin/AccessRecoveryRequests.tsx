import { useEffect, useState } from "react";
import type { AccessRecoveryRequest } from "../../shared/admin/apiContracts";
import { listAccessRecoveryRequests, resolvePasswordRecoveryRequest } from "../../shared/admin/client";
import { getActiveProfilePreview } from "../../shared/profilePreviewState";
import ConfirmActionDialog from "../../shared/ui/ConfirmActionDialog";

const dates = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", dateStyle: "medium", timeStyle: "short" });
export default function AccessRecoveryRequests({ refreshKey }: { refreshKey: number }) {
  const [requests, setRequests] = useState<AccessRecoveryRequest[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<AccessRecoveryRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState("");
  const readOnly = Boolean(getActiveProfilePreview());
  useEffect(() => {
    let active = true;
    void listAccessRecoveryRequests().then(rows => { if (active) { setRequests(rows); setError(""); } }, () => { if (active) setError("No se pudieron consultar las solicitudes de acceso."); });
    return () => { active = false; };
  }, [refreshKey, version]);
  async function resolve() {
    if (!selected || busy || readOnly) return;
    setBusy(true); setError("");
    try {
      await resolvePasswordRecoveryRequest(selected.requesterEmail);
      setRequests(current => current?.filter(row => row.requesterEmail !== selected.requesterEmail) ?? []);
      setNotice(`Solicitud de ${selected.requesterEmail} marcada como atendida.`);
      setSelected(null);
    } catch { setError("No se pudo marcar la solicitud. Inténtalo nuevamente."); }
    finally { setBusy(false); }
  }
  return <section aria-labelledby="access-recovery-heading" className="fni-data-panel space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="access-recovery-heading" className="text-base font-semibold">Solicitudes de recuperación de acceso</h2><span className="text-sm text-slate-600">{requests ? `${requests.length} pendientes` : "Consultando…"}</span></div>
    {error && !selected && <p role="alert" className="text-sm text-rose-700">{error} <button type="button" onClick={() => setVersion(value => value + 1)} className="min-h-11 rounded px-2 font-medium underline">Reintentar</button></p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {requests?.length === 0 && <p className="text-sm text-slate-600">No hay solicitudes pendientes.</p>}
    {Boolean(requests?.length) && <><p className="text-sm text-slate-600">Marca una solicitud como atendida después de confirmar que la persona recuperó su acceso. Esta acción no cambia su contraseña.</p><ul className="divide-y divide-slate-200">{requests?.map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0 break-words text-sm [overflow-wrap:anywhere]"><p className="font-medium">{row.requesterEmail}</p><p className="mt-1 text-slate-500">{dates.format(new Date(row.at))}</p></div><button type="button" disabled={readOnly || busy} onClick={() => setSelected(row)} className="fni-toolbar-button disabled:opacity-50">Marcar atendida</button></li>)}</ul></>}
    {selected && <ConfirmActionDialog title="¿Marcar la solicitud como atendida?" description={`Confirma que ${selected.requesterEmail} ya recuperó su acceso. Este paso conserva el historial y no restablece su contraseña.`} confirmLabel="Marcar atendida" destructive={false} busy={busy} error={error} onCancel={() => { setSelected(null); setError(""); }} onConfirm={() => void resolve()} />}
  </section>;
}
