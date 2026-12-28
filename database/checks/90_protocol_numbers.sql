\set QUIET on
-- Protocol numbers stay unique (issue #2614, scenarios 3 and 5). Everything runs in a
-- transaction that is rolled back. The database must refuse a repeated folio number and a
-- repeated deed number in one notary, year and protocol, and accept the same number for
-- another notary, another year or the other protocol.
BEGIN;

CREATE TEMP TABLE vv_protocol_results (line text) ON COMMIT DROP;

INSERT INTO people (version, first_name, last_name, identification_number, is_client,
                    fk_id_identification_type, notary_registration_number)
VALUES (0, 'VV', 'ProtocolA', 'vv-protocol-a', false, 1, 9101),
       (0, 'VV', 'ProtocolB', 'vv-protocol-b', false, 1, 9102);

INSERT INTO folio_types (version, name, enabled, is_auxiliary)
VALUES (0, 'VV principal', true, false),
       (0, 'VV auxiliary', true, true);

INSERT INTO folios (version, number, year_number, status, fk_id_folio_type, fk_id_notary_person)
SELECT 0, 1, 2026, 'Nuevo', t.id, p.id
FROM folio_types t, people p
WHERE t.name = 'VV principal' AND p.identification_number = 'vv-protocol-a';

DO $$
DECLARE
    notary_a integer;
    notary_b integer;
    principal integer;
    auxiliary integer;
BEGIN
    SELECT id INTO notary_a FROM people WHERE identification_number = 'vv-protocol-a';
    SELECT id INTO notary_b FROM people WHERE identification_number = 'vv-protocol-b';
    SELECT id INTO principal FROM folio_types WHERE name = 'VV principal';
    SELECT id INTO auxiliary FROM folio_types WHERE name = 'VV auxiliary';

    BEGIN
        INSERT INTO folios (version, number, year_number, status, fk_id_folio_type, fk_id_notary_person)
        VALUES (0, 1, 2026, 'Nuevo', principal, notary_a);
        INSERT INTO vv_protocol_results VALUES ('FAIL duplicate folio number was accepted');
    EXCEPTION WHEN unique_violation OR exclusion_violation THEN
        INSERT INTO vv_protocol_results VALUES ('PASS duplicate folio number is refused');
    WHEN OTHERS THEN
        INSERT INTO vv_protocol_results VALUES ('FAIL duplicate folio number failed for another reason: ' || SQLERRM);
    END;

    BEGIN
        INSERT INTO folios (version, number, year_number, status, fk_id_folio_type, fk_id_notary_person)
        VALUES (0, 1, 2026, 'Nuevo', principal, notary_b);
        INSERT INTO vv_protocol_results VALUES ('PASS the same folio number is accepted for another notary');
    EXCEPTION WHEN OTHERS THEN
        INSERT INTO vv_protocol_results VALUES ('FAIL the same folio number was refused for another notary: ' || SQLERRM);
    END;

    BEGIN
        INSERT INTO folios (version, number, year_number, status, fk_id_folio_type, fk_id_notary_person)
        VALUES (0, 1, 2025, 'Nuevo', principal, notary_a);
        INSERT INTO vv_protocol_results VALUES ('PASS the same folio number is accepted for another year');
    EXCEPTION WHEN OTHERS THEN
        INSERT INTO vv_protocol_results VALUES ('FAIL the same folio number was refused for another year: ' || SQLERRM);
    END;

    BEGIN
        INSERT INTO folios (version, number, year_number, status, fk_id_folio_type, fk_id_notary_person)
        VALUES (0, 1, 2026, 'Nuevo', auxiliary, notary_a);
        INSERT INTO vv_protocol_results VALUES ('PASS the same folio number is accepted for the other protocol');
    EXCEPTION WHEN OTHERS THEN
        INSERT INTO vv_protocol_results VALUES ('FAIL the same folio number was refused for the other protocol: ' || SQLERRM);
    END;
END $$;

INSERT INTO deeds (version, number, deed_date, body, status)
VALUES (0, 7, DATE '2026-06-01', 'vv deed a', 'Sin Firmar'),
       (0, 7, DATE '2026-06-01', 'vv deed b', 'Sin Firmar');

UPDATE folios SET fk_id_deed = (SELECT id FROM deeds WHERE body = 'vv deed a')
WHERE number = 1 AND year_number = 2026
  AND fk_id_notary_person = (SELECT id FROM people WHERE identification_number = 'vv-protocol-a')
  AND fk_id_folio_type = (SELECT id FROM folio_types WHERE name = 'VV principal');

INSERT INTO folios (version, number, year_number, status, fk_id_folio_type, fk_id_notary_person)
SELECT 0, 2, 2026, 'Nuevo', t.id, p.id
FROM folio_types t, people p
WHERE t.name = 'VV principal' AND p.identification_number = 'vv-protocol-a';

DO $$
BEGIN
    BEGIN
        UPDATE folios SET fk_id_deed = (SELECT id FROM deeds WHERE body = 'vv deed b')
        WHERE number = 2 AND year_number = 2026
          AND fk_id_notary_person = (SELECT id FROM people WHERE identification_number = 'vv-protocol-a');
        INSERT INTO vv_protocol_results VALUES ('FAIL duplicate deed number was accepted');
    EXCEPTION WHEN unique_violation OR exclusion_violation THEN
        INSERT INTO vv_protocol_results VALUES ('PASS duplicate deed number is refused');
    WHEN OTHERS THEN
        INSERT INTO vv_protocol_results VALUES ('FAIL duplicate deed number failed for another reason: ' || SQLERRM);
    END;
END $$;

SELECT line FROM vv_protocol_results ORDER BY line DESC;

ROLLBACK;
