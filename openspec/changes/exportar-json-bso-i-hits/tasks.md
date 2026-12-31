# Tasks

## 1. Export BSO

- [ ] 1.1 Afegir helper de descàrrega JSON (Blob + `<a download>`) i nom de fitxer amb data a `public/js/admin/settings.js`; verificar amb una prova unitària/manual que genera un fitxer amb el contingut esperat
- [ ] 1.2 Afegir el botó «Exportar JSON» al costat de «Importar JSON» a la vista BSO, exportant `view.items` amb `normalized`; verificar que amb llista buida mostra «No hi ha res a exportar» i no descarrega
- [x] 1.3 Verificar que el fitxer exportat es pot enganxar i importar de nou sense errors (prova manual o test del normalitzador d'import)

## 2. Revisió

- [ ] 2.1 Executar lint/prettier del projecte i comprovar visualment la disposició dels botons a la pantalla BSO
