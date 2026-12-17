# Simulador aislado
Origen 05c5c9e. Ejecutar npm test con Node 22 o posterior. El simulador usa módulos ES, sin dependencias externas. Los cambios viven en memoria en una pestaña. El selector de rol solo simula la interfaz. No representa permisos de servidor.

## Recorrido
1. Entra como Administrador. Busca DEMO ALFA en Aplicar pago. Elige BANCO DEMO y Transferencia. Confirma el pago del periodo.
2. Comprueba en Conciliación que sigue pendiente. Aprueba y pulsa Actualizar. El total recibido sube de 1500 a 3000 y los intereses de 300 a 600.
3. Entra como Gerente para programar una visita en Seguimiento. Comprueba el registro desde Visitas en la misma pestaña.
4. Recarga para restaurar los ejemplos. No uses datos reales ni documentos personales.

## Límites
La comparación con Apps Script está pendiente. Las vistas de seguimiento son parciales. El cálculo de motos es provisional. Faltan validaciones de cortes, bonos, excepciones por usuario, planes combinados, reversas, refinanciamiento, nómina, gastos programados, integraciones y auditoría de servidor. No usar para decisiones de crédito ni cobros reales. El cambio de contraseña y los envíos están deshabilitados.
