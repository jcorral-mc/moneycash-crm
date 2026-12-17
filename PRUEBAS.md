# Simulador aislado
Origen 05c5c9e. Ejecutar npm test con Node 22 o posterior. El simulador usa módulos ES, sin dependencias externas. Los cambios viven en memoria en una pestaña. El selector de rol solo simula la interfaz. No representa permisos de servidor.

## Recorrido
1. Entra como Administrador. Busca DEMO ALFA en Pago regular. Elige BANCO DEMO y Transferencia. Confirma el pago del periodo.
2. Comprueba en Conciliación que sigue pendiente. Aprueba y pulsa Actualizar. El total recibido sube de 1500 a 3000 y los intereses de 300 a 600.
3. Entra como Gerente para programar una visita en Visitas. Comprueba el registro desde Visitas en la misma pestaña.
4. Recarga para restaurar los ejemplos. No uses datos reales ni documentos personales.

## Límites
Comparación parcial con CRM MONEY CASH 2027 en compensaciones, Yadea, colocación y pronto pago. Las vistas de seguimiento son parciales. Faltan validaciones de cortes, bonos, excepciones por usuario, planes combinados, reversas, refinanciamiento, nómina, gastos programados, integraciones y auditoría de servidor. No usar para decisiones de crédito ni cobros reales. El cambio de contraseña y los envíos están deshabilitados.

## Jurídico
En Administrador abre Cobranza → Pago jurídico. Envía $2,000 de DEMO OMEGA a Conciliación y aprueba desde Finanzas y Gestión. El saldo MC pasa de $15,000 a $13,000 y la demanda se conserva en $22,000. En Inicio, Jurídico del Mes cambia de −$12,000 a −$10,000 y la utilidad permanece en $300. En el perfil Jurídico se simula el permiso individual de alta manual. La configuración por persona y las notificaciones reales quedan fuera del piloto.

## Corte privado
La pantalla de comparación es independiente del simulador. Usa únicamente el identificador publicable del piloto. Cada usuario necesita una cuenta verificada y una entrada específica en la lista de lectura del servidor. El selector de roles ficticios no da acceso. Ninguna sesión de prueba autoriza movimientos. No importar archivos reales en este repositorio.

El proceso privado lee una versión estable, aplica normalizar.mjs a bloques con encabezados conocidos, conserva números de fila y compara cantidades y sumas antes de habilitar la revisión. Bancos contiene dos bloques con encabezados en filas 2 y 30. No interpretar los identificadores sustitutos como identidad definitiva. Los homónimos requieren verificación por crédito antes de cualquier escritura. Los convenios y códigos de categoría no homologados quedan en revisión. No activar usuarios de la hoja, sesiones, alertas, envíos, operaciones externas ni publicación de datos. Los scripts SQL definen estructuras del piloto. No ejecutar en producción. No hay sincronización automática.

## Dashboard privado
Las tarjetas consultan el corte fijo. Cartera exige saldo positivo. Cobranza enumera cuotas pendientes anteriores al día local del corte con importe pendiente, sin clasificar mora ni aplicar multas. Jurídico suma saldo MC positivo y Bancos suma saldo sistema. Revisar saldos compara capital e interés contra el saldo y señala diferencias mayores a un centavo o datos ausentes. La ficha no asigna un calendario si hay más de un crédito identificado. El cruce por código de cliente sigue sujeto a homónimos. Ninguna alerta modifica la hoja ni el corte.

La raíz y corte.html abren la consulta de Supabase con autenticación. Los ejemplos quedan únicamente en simulador.html. Si falla el acceso privado, la aplicación no sustituye la cartera por ejemplos.

La recuperación se inicia en la pantalla de acceso mediante el correo del piloto. El enlace debe abrirse en el mismo navegador. El proyecto necesita permitir la dirección raíz del sitio privado como retorno. Las pruebas locales simulan Supabase y no envían correo.
