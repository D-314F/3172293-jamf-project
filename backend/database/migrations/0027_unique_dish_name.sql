-- 0027_unique_dish_name.sql
-- Limpieza segura de platillos duplicados (conservando el ID original) e índice único por nombre normalizado

DELETE FROM public.dishes d
WHERE d.id NOT IN (
    SELECT MIN(id)
    FROM public.dishes
    GROUP BY LOWER(TRIM(dish_name))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dishes_unique_name
    ON public.dishes (LOWER(TRIM(dish_name)));
