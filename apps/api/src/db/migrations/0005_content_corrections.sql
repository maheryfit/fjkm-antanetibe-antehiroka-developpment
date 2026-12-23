-- Corrections de contenu demandées par le référent (2026-12-23). Chaque instruction ne s'applique que si l'ancienne valeur est
-- encore là : rejouée, ou sur une base déjà corrigée à la main, elle ne change rien.

-- Le verset « Misaora an’i Jehovah ry fanahiko » est de Salamo 103:1, pas de Salamo 1:1.
UPDATE `settings`
SET `value` = JSON_SET(`value`, '$.foreword.verses[0].ref', 'Salamo 103:1'), `updated_at` = UTC_TIMESTAMP(3)
WHERE `key` = 'site.book' AND JSON_UNQUOTE(JSON_EXTRACT(`value`, '$.foreword.verses[0].ref')) = 'Salamo 1:1';
--> statement-breakpoint

-- RAZANAJANDRY Victoire : « 1922 – 2000 » et non « 1922 – 20002 ».
UPDATE `settings`
SET `value` = CAST(REPLACE(CAST(`value` AS CHAR), '1922 – 20002', '1922 – 2000') AS JSON), `updated_at` = UTC_TIMESTAMP(3)
WHERE `key` = 'site.book' AND CAST(`value` AS CHAR) LIKE '%1922 – 20002%';
--> statement-breakpoint

-- L'entrée « 1829 » (règne de Ranavalona II) : elle monte sur le trône en 1868, probablement 1869, l'année de son baptême.
-- Les traductions de l'étiquette d'abord (elles retrouvent l'entrée par son ancienne étiquette), puis la source.
UPDATE `content_translations`
SET `fields` = JSON_SET(`fields`, '$.label', '1869'), `version` = `version` + 1, `updated_at` = UTC_TIMESTAMP(3)
WHERE `entity_type` = 'timeline_entry'
  AND JSON_UNQUOTE(JSON_EXTRACT(`fields`, '$.label')) = '1829'
  AND `entity_id` IN (SELECT `id` FROM `timeline_entries` WHERE `label` = '1829' AND `body` LIKE '%Ranavalona II%');
--> statement-breakpoint
UPDATE `timeline_entries`
SET `label` = '1869', `sort_year` = 1869, `version` = `version` + 1, `updated_at` = UTC_TIMESTAMP(3)
WHERE `label` = '1829' AND `body` LIKE '%Ranavalona II%' AND `deleted_at` IS NULL;
