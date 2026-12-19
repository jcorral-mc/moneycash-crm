## Finanzas del corte privado

Abrir Finanzas y seleccionar Resultados, Bancos, Cruce de gastos, Acreedores o Ensayar movimiento. La primera consulta verifica las páginas de Movimientos, Acreedores, Desglose y Libro de bancos. El selector usa el mes calendario limitado al día de la copia. Los saldos de cuentas y acreedores son los del corte y no se proyectan hacia atrás.

Resultados preliminares usa el desglose de ingresos con mínimos separados, exclusión de capital y recuperaciones según el tablero, y categorías de Movimientos para egresos. No duplicar gastos leyendo también el libro. El flujo externo excluye las filas identificadas como transferencia por origen. El neto de traspasos solo es un control global. El cruce busca una coincidencia por cuenta, día e importe en centavos, consumiendo cada fila una vez. No establece identidad contable por folio. Se necesita comparar con el cierre de Script y verificar las categorías de origen codificadas.

El ensayo de saldos vive en memoria, separado de los pagos de prueba. Las entradas, salidas, devoluciones de capital y traspasos no generan avisos ni se contabilizan en el estado de resultados. Para probar, cambiar de cuenta, revisar el movimiento, confirmar, regresar al módulo y reiniciar el ensayo. Confirmar que los inactivos con saldo figuran en revisión. No usar este ensayo para registrar operaciones reales.
