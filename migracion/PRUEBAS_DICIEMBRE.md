## Revisión del 25 de diciembre

Contraste con CRM MONEY CASH 2027. Sustituye las notas anteriores donde difieran. Probar únicamente con escenarios ficticios y la copia de consulta.

- _r122Paso_ y _r122Periodo_ exigen calendario único para renovar, última cuota en diciembre durante diciembre 2026 y visto bueno en orden. Reactivación se resuelve únicamente por Hugo. Probar rechazo con motivo.
- _exp27Banco_, _exp27Decision_ y frontendComprobanteExp27 exigen integración, control de saldo y comprobante previo al surtido. Ensayar saldo cero, saldo distinto y doble clic. El piloto emplea titular y cuenta sintéticos y comprobante de prueba.
- YADEA-V7 sustituye la tarifa anterior para nuevas cotizaciones. Comparar los tres plazos, anualidad en mes 12 y liquidación en meses 3, 4, 12 y último. Ahorro usa los valores predeterminados de _ay27Defaults_.
- Ruta de campo usa horario de _r27Clock_ y cierre por Hugo. Simular faltantes, evidencia y cierre repetido.
- Guardar únicamente los escenarios de Gestión y campo en ensayo_mc, aislados por lector y corte. Verificar conflicto de versiones, denegación de acceso y reanudación. No enviar nombres del directorio, archivos, coordenadas, credenciales ni cuentas reales.

El cálculo de alta de Script mantiene el abono en cada vencimiento y redondea los medios pagos. Para Americano registra solo interés en el importe de la última cuota y guarda el capital en una columna separada. Comprobar capital una sola vez al conciliar. Probar pronto pago quincenal con abono neto en banco y baja íntegra de la cuota.

### Alcance de esta entrega

El resumen de Gestión cuenta filas de Tubería, Visitas y Solicitudes por mes de registro y estado. El corte no es una sincronización. Los ejecutivos no identificados se agrupan en Otros. La tabla privada de indicadores no guarda nombres de clientes. El panel, los expedientes ficticios y las rutas de prueba se guardan por cuenta y por versión de la copia. Antes de salir comprobar el mensaje de guardado. Si cambia la versión en otra pestaña se interrumpe la escritura para evitar sobrescribirla. El ensayo de pagos y el bancario siguen en memoria.

La encuesta utiliza 20 respuestas ficticias editables. La lista de documentos es seleccionable. La integración y la evidencia no cargan archivos. La bitácora pertenece al ensayo, sin valor de autorización. La caducidad de ocho días se calcula al consultar las etapas iniciales. Los indicadores de colocación usan el desglose como fuente secundaria. La comisión pendiente de verificar no se estima. El ahorro usa la configuración de Sheets del 25 de diciembre, que sustituye a los valores de fábrica. El cálculo de impuntualidad de Script aún declara tres días de gracia, por lo que requiere contrastarse con la política comercial.

Falta homologar permisos reales, captura documental y carpeta única, excepciones de pagos, reversas, nómina, cierre contable, bloqueo de conciliación por perfil, notificaciones y reversión entre módulos. Las rutinas de prueba no pueden emitir órdenes, transferir fondos ni cambiar la fuente de operación.

## Control de calendarios
Consultar Inicio → Calendarios por revisar. Un crédito activo puede cuadrar en saldo y tener cero o varios calendarios. Conservar las filas de origen y evitar que cuotas sin vínculo único entren en la lista de cobro por fecha. No resolver por coincidencia de nombre.
