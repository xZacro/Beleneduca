export default function PrivacyGuidance() {
  return <div className="min-w-0 space-y-4">
    <section aria-labelledby="privacy-data-title" className="fni-data-panel p-5 sm:p-6">
      <h2 id="privacy-data-title" className="text-lg font-semibold text-slate-900">Tus datos en FNI</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">La plataforma utiliza información de tu cuenta para identificarte y aplicar los permisos de tu perfil.</p>
      <dl className="mt-5 divide-y divide-slate-100 text-sm">
        <div className="py-3 first:pt-0"><dt className="font-semibold text-slate-900">Cuenta</dt><dd className="mt-1 leading-relaxed text-slate-600">Nombre, correo, perfil de acceso y colegio asociado, cuando corresponde.</dd></div>
        <div className="py-3"><dt className="font-semibold text-slate-900">Acceso y actividad</dt><dd className="mt-1 leading-relaxed text-slate-600">Sesiones y registros de acciones de la plataforma para apoyar el control de accesos y la trazabilidad.</dd></div>
        <div className="py-3 last:pb-0"><dt className="font-semibold text-slate-900">Documentos</dt><dd className="mt-1 leading-relaxed text-slate-600">Los PDF pueden incluir datos de trabajadores, estudiantes y apoderados. Revísalos con especial cuidado antes de cargarlos o compartirlos.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="privacy-care-title" className="fni-data-panel p-5 sm:p-6">
      <h2 id="privacy-care-title" className="text-lg font-semibold text-slate-900">Cómo cuidar los documentos</h2>
      <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-relaxed text-slate-600 marker:text-slate-400">
        <li>Carga solo los datos necesarios para el indicador y verifica el colegio y el ciclo antes de guardar.</li>
        <li>Si el PDF incluye datos personales que no se necesitan, prepara una copia sin esos datos antes de subirlo.</li>
        <li>Descarga y comparte documentos únicamente con personas autorizadas para la tarea. En equipos compartidos, retira las copias descargadas y cierra tu sesión.</li>
      </ul>
    </section>

    <section aria-labelledby="privacy-rights-title" className="fni-data-panel p-5 sm:p-6">
      <h2 id="privacy-rights-title" className="text-lg font-semibold text-slate-900">Consultas sobre tus datos personales</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">Puedes solicitar información sobre tus datos y pedir su corrección o eliminación cuando corresponda. Esto también puede involucrar datos incluidos en documentos, no solo tu cuenta de FNI.</p>
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
        <p className="font-semibold">Contacto de privacidad por definir</p>
        <p className="mt-1">La Fundación aún no ha definido el contacto específico para estas solicitudes. Si necesitas ejercer tus derechos, comunícate directamente con la Fundación para que te indique cómo proceder.</p>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">No envíes contraseñas ni documentos sensibles para hacer una consulta inicial. El canal institucional debe estar disponible también para personas sin cuenta en FNI.</p>
      <details className="mt-5 rounded-xl border border-slate-200 p-4 text-sm text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-900">Aviso de privacidad institucional</summary>
        <p className="mt-3 leading-relaxed">Su contenido y publicación están pendientes de validación por la Fundación. La información de esta pantalla es orientativa y no reemplaza ese aviso.</p>
      </details>
    </section>
  </div>;
}
