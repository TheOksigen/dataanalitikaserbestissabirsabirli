-- TexnoModa Ulduz Sxemi (Star Schema) — PostgreSQL DDL & COPY
-- Təmizlənmiş CSV fayllarını (etl/cleaned/) birbaşa yükləmək üçün hazırdır.

CREATE TABLE IF NOT EXISTS dim_tarix (
    tarix       DATE PRIMARY KEY,
    il          INT NOT NULL,
    rub         VARCHAR(2) NOT NULL,
    ay_no       INT NOT NULL,
    ay_adi      VARCHAR(10) NOT NULL,
    ay_il       VARCHAR(7) NOT NULL,
    hefte_gunu  INT NOT NULL,
    hefte_sonu  SMALLINT NOT NULL
);

CREATE TABLE IF NOT EXISTS dim_filial (
    filial_kodu   VARCHAR(10) PRIMARY KEY,
    filial_adi    VARCHAR(100) NOT NULL,
    seher         VARCHAR(50),
    acilis_tarixi DATE,
    sahe_m2       INT,
    isci_sayi     INT,
    kanal         VARCHAR(20) NOT NULL
);

CREATE TABLE IF NOT EXISTS dim_kampaniya (
    kampaniya_id  VARCHAR(10) PRIMARY KEY,
    kampaniya_adi VARCHAR(100) NOT NULL,
    il            INT NOT NULL,
    baslama       DATE NOT NULL,
    bitme         DATE NOT NULL,
    gun_sayi      INT NOT NULL,
    endirim_faizi NUMERIC(5,4) NOT NULL,
    ehate         VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS dim_mehsul (
    mehsul_kodu     VARCHAR(20) PRIMARY KEY,
    mehsul_adi      VARCHAR(200) NOT NULL,
    kateqoriya      VARCHAR(50) NOT NULL,
    alt_kateqoriya  VARCHAR(50) NOT NULL,
    mehsul_tipi     VARCHAR(50) NOT NULL,
    brend           VARCHAR(60) NOT NULL,
    maya_deyeri     NUMERIC(12,2) NOT NULL,
    siyahi_qiymeti  NUMERIC(12,2) NOT NULL,
    menbe_vereq     VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS fact_satis (
    sifaris_no        VARCHAR(20) NOT NULL,
    setir             INT NOT NULL,
    tarix             DATE NOT NULL REFERENCES dim_tarix(tarix),
    il                INT NOT NULL,
    ay_no             INT NOT NULL,
    filial_kodu       VARCHAR(10) NOT NULL REFERENCES dim_filial(filial_kodu),
    kanal             VARCHAR(20) NOT NULL,
    onlayn_alt_kanal  VARCHAR(30),
    mehsul_kodu       VARCHAR(20) NOT NULL REFERENCES dim_mehsul(mehsul_kodu),
    miqdar            INT NOT NULL,
    vahid_qiymet      NUMERIC(12,2) NOT NULL,
    endirim_faizi     NUMERIC(5,4) NOT NULL,
    umumi_satis       NUMERIC(12,2) NOT NULL,
    endirim_meblegi   NUMERIC(12,2) NOT NULL,
    xalis_satis       NUMERIC(12,2) NOT NULL,
    maya_cemi         NUMERIC(12,2) NOT NULL,
    menfeet           NUMERIC(12,2) NOT NULL,
    odenis            VARCHAR(30) NOT NULL,
    catdirilma        VARCHAR(30) NOT NULL,
    cins              VARCHAR(15),
    yas_qrupu         VARCHAR(15),
    kampaniya_id      VARCHAR(10),
    kampaniya_adi     VARCHAR(100),
    PRIMARY KEY (sifaris_no, setir)
);

CREATE TABLE IF NOT EXISTS fact_qaytarma (
    qaytarma_id     VARCHAR(20) PRIMARY KEY,
    sifaris_no      VARCHAR(20) NOT NULL,
    setir           INT NOT NULL,
    qaytarma_tarixi DATE NOT NULL,
    il              INT NOT NULL,
    ay_no           INT NOT NULL,
    filial_kodu     VARCHAR(10) REFERENCES dim_filial(filial_kodu),
    kanal           VARCHAR(20),
    mehsul_kodu     VARCHAR(20) REFERENCES dim_mehsul(mehsul_kodu),
    kateqoriya      VARCHAR(50),
    alt_kateqoriya  VARCHAR(50),
    say             INT NOT NULL,
    sebeb           VARCHAR(100) NOT NULL,
    geri_odenis_azn NUMERIC(12,2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fact_satis_tarix ON fact_satis(tarix);
CREATE INDEX IF NOT EXISTS idx_fact_satis_filial ON fact_satis(filial_kodu);
CREATE INDEX IF NOT EXISTS idx_fact_satis_mehsul ON fact_satis(mehsul_kodu);
CREATE INDEX IF NOT EXISTS idx_fact_qaytarma_mehsul ON fact_qaytarma(mehsul_kodu);

-- Nümunə psql yükləmə əmrləri (etl/cleaned qovluğundan):
-- \copy dim_tarix FROM 'etl/cleaned/dim_tarix.csv' CSV HEADER;
-- \copy dim_filial FROM 'etl/cleaned/dim_filial.csv' CSV HEADER NULL '';
-- \copy dim_kampaniya FROM 'etl/cleaned/dim_kampaniya.csv' CSV HEADER;
-- \copy dim_mehsul FROM 'etl/cleaned/dim_mehsul.csv' CSV HEADER;
-- \copy fact_satis FROM 'etl/cleaned/fact_satis.csv' CSV HEADER NULL '';
-- \copy fact_qaytarma FROM 'etl/cleaned/fact_qaytarma.csv' CSV HEADER NULL '';
