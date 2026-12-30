# Tasks

## 1. QR d’entrada a la pantalla Hitster

- [x] 1.1 Reutilitzar la resolució de l’origen de xarxa i la generació de QR de la pantalla general dins de la vista Hitster, construint l’enllaç `/player?room=<codi>`; verificar que el QR codifica la sala correcta.
- [x] 1.2 Afegir a la vista Hitster el bloc d’entrada amb QR, URL/codi i instrucció d’escaneig només en estat `lobby`, mantenint la llista de jugadors separada; verificar el HTML de la TV i de la finestra emergent abans de començar.
- [x] 1.3 Fer que el refresc de la vista elimini el bloc d’entrada quan l’estat passa a `playing` o `finished`; verificar la transició sense recarregar la pàgina.

## 2. Cobertura i regressió

- [x] 2.1 Afegir o ajustar tests de pantalla per a Hitster BSO, Hitster musical i Hitster Custom, cobrint QR visible al lobby i absent quan la partida comença; verificar amb el test de pantalla o una prova de renderitzat equivalent.
- [x] 2.2 Verificar que l’enllaç QR continua obrint `/player?room=<codi>` i que l’entrada tardana directa no es modifica; verificar amb el test de player/join existent.
- [x] 2.3 Executar comprovacions de sintaxi i `openspec validate "qr-entrada-lobby-tv" --strict`, corregint qualsevol error abans de donar el canvi per preparat.
