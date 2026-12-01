## Motivo

El catálogo personal y el editor dependen de `public.skills.command`. Lia
tiene la tabla con RLS por propietario y le falta esa columna. El script
histórico intenta crear su índice antes de que una tabla existente reciba
la columna.

## Cambio

Aplicar una migración aditiva en Lia que añade `command` nullable, exige
unicidad del comando por propietario y solicita la recarga de PostgREST.
Corregir el orden del script histórico para instalaciones actualizadas desde
un esquema anterior.

Verificar creación y edición con el formulario de Ajustes, una sesión
autorizada y la lectura posterior de la misma skill.
