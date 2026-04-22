import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Car,
  CheckCircle2,
  Fuel,
  Search,
  AlertTriangle,
  Calculator,
} from "lucide-react";

type FuelType = "benzine" | "diesel";

type TariffBracket = {
  from: number;
  to: number;
  base: number;
  rate: number;
};

type Tariff = {
  key: string;
  label: string;
  start: string;
  end: string;
  co2Mode: "NEDC" | "WLTP";
  dieselThreshold: number;
  dieselRate: number;
  brackets: TariffBracket[];
};

type LookupOption = {
  id: string;
  key: string;
  label: string;
  value: number;
  rowIndex: number;
};

type LookupRequestDebug = {
  dataset: string;
  url: string;
  status: number | null;
  rowCount: number;
  checkedFields: string[];
  availableValues: Record<string, unknown[]>;
  foundOptions: LookupOption[];
  note: string | null;
};

type LookupDebug = {
  kenteken?: string;
  dataset?: string;
  rowCount?: number;
  optionCount?: number;
  requests?: LookupRequestDebug[];
  fatalError?: string;
};

type ResultIdle = {
  state: "idle";
};

type ResultError = {
  state: "error";
  message: string;
};

type ResultOk = {
  state: "ok";
  fuelType: FuelType;
  co2: number;
  co2Mode: "NEDC" | "WLTP";
  tariffType: string;
  firstAdmissionDate: string;
  rdwApprovalDate: string;
  totalMonths: number;
  depreciationPct: number;
  bestTariff: Tariff;
  bestGrossBpm: number;
  netBpm: number;
  taxationReductionPct: number;
  estimatedTaxationBpm: number;
  candidates: Array<{
    key: string;
    label: string;
    period: string;
    co2Mode: "NEDC" | "WLTP";
    tariffType: string;
    baseBpm: number;
    dieselSurcharge: number;
    grossBpm: number;
  }>;
};

type CalcResult = ResultIdle | ResultError | ResultOk;

const TODAY = new Date();
const TODAY_STR = formatDateForInput(TODAY);

const TARIFFS: Tariff[] = [
  {
    key: "2016",
    label: "2016",
    start: "2016-01-01",
    end: "2016-12-31",
    co2Mode: "NEDC",
    dieselThreshold: 67,
    dieselRate: 86.43,
    brackets: [
      { from: 0, to: 79, base: 175, rate: 6 },
      { from: 79, to: 106, base: 649, rate: 69 },
      { from: 106, to: 155, base: 2512, rate: 124 },
      { from: 155, to: 174, base: 8588, rate: 239 },
      { from: 174, to: Infinity, base: 13129, rate: 478 },
    ],
  },
  {
    key: "2017",
    label: "2017",
    start: "2017-01-01",
    end: "2017-12-31",
    co2Mode: "NEDC",
    dieselThreshold: 65,
    dieselRate: 86.69,
    brackets: [
      { from: 0, to: 76, base: 353, rate: 2 },
      { from: 76, to: 102, base: 505, rate: 66 },
      { from: 102, to: 150, base: 2221, rate: 145 },
      { from: 150, to: 168, base: 9181, rate: 238 },
      { from: 168, to: Infinity, base: 13465, rate: 475 },
    ],
  },
  {
    key: "2018",
    label: "2018",
    start: "2018-01-01",
    end: "2018-12-31",
    co2Mode: "NEDC",
    dieselThreshold: 63,
    dieselRate: 87.38,
    brackets: [
      { from: 0, to: 73, base: 356, rate: 2 },
      { from: 73, to: 98, base: 502, rate: 63 },
      { from: 98, to: 144, base: 2077, rate: 139 },
      { from: 144, to: 162, base: 8471, rate: 229 },
      { from: 162, to: Infinity, base: 12593, rate: 458 },
    ],
  },
  {
    key: "2019",
    label: "2019",
    start: "2019-01-01",
    end: "2019-12-31",
    co2Mode: "NEDC",
    dieselThreshold: 61,
    dieselRate: 88.43,
    brackets: [
      { from: 0, to: 71, base: 360, rate: 2 },
      { from: 71, to: 95, base: 502, rate: 60 },
      { from: 95, to: 139, base: 1942, rate: 131 },
      { from: 139, to: 156, base: 7706, rate: 215 },
      { from: 156, to: Infinity, base: 11361, rate: 429 },
    ],
  },
  {
    key: "2020-H1",
    label: "1 jan 2020 t/m 30 jun 2020",
    start: "2020-01-01",
    end: "2020-06-30",
    co2Mode: "NEDC",
    dieselThreshold: 59,
    dieselRate: 89.85,
    brackets: [
      { from: 0, to: 68, base: 366, rate: 2 },
      { from: 68, to: 91, base: 502, rate: 59 },
      { from: 91, to: 133, base: 1859, rate: 129 },
      { from: 133, to: 150, base: 7277, rate: 212 },
      { from: 150, to: Infinity, base: 10881, rate: 424 },
    ],
  },
  {
    key: "2020-H2",
    label: "1 jul 2020 t/m 31 dec 2020",
    start: "2020-07-01",
    end: "2020-12-31",
    co2Mode: "WLTP",
    dieselThreshold: 80,
    dieselRate: 78.82,
    brackets: [
      { from: 0, to: 90, base: 366, rate: 1 },
      { from: 90, to: 116, base: 456, rate: 57 },
      { from: 116, to: 162, base: 1938, rate: 124 },
      { from: 162, to: 180, base: 7642, rate: 204 },
      { from: 180, to: Infinity, base: 11314, rate: 408 },
    ],
  },
  {
    key: "2021",
    label: "2021",
    start: "2021-01-01",
    end: "2021-12-31",
    co2Mode: "WLTP",
    dieselThreshold: 77,
    dieselRate: 83.59,
    brackets: [
      { from: 0, to: 86, base: 372, rate: 1 },
      { from: 86, to: 111, base: 458, rate: 60 },
      { from: 111, to: 155, base: 1958, rate: 132 },
      { from: 155, to: 172, base: 7766, rate: 216 },
      { from: 172, to: Infinity, base: 11438, rate: 432 },
    ],
  },
  {
    key: "2022",
    label: "2022",
    start: "2022-01-01",
    end: "2022-12-31",
    co2Mode: "WLTP",
    dieselThreshold: 75,
    dieselRate: 86.67,
    brackets: [
      { from: 0, to: 84, base: 376, rate: 1 },
      { from: 84, to: 109, base: 460, rate: 62 },
      { from: 109, to: 152, base: 2010, rate: 137 },
      { from: 152, to: 168, base: 7901, rate: 224 },
      { from: 168, to: Infinity, base: 11485, rate: 448 },
    ],
  },
  {
    key: "2023",
    label: "2023",
    start: "2023-01-01",
    end: "2023-12-31",
    co2Mode: "WLTP",
    dieselThreshold: 73,
    dieselRate: 96.51,
    brackets: [
      { from: 0, to: 82, base: 400, rate: 2 },
      { from: 82, to: 106, base: 564, rate: 68 },
      { from: 106, to: 148, base: 2196, rate: 149 },
      { from: 148, to: 165, base: 8454, rate: 244 },
      { from: 165, to: Infinity, base: 12602, rate: 489 },
    ],
  },
  {
    key: "2024",
    label: "2024",
    start: "2024-01-01",
    end: "2024-12-31",
    co2Mode: "WLTP",
    dieselThreshold: 71,
    dieselRate: 106.07,
    brackets: [
      { from: 0, to: 80, base: 440, rate: 2 },
      { from: 80, to: 104, base: 600, rate: 76 },
      { from: 104, to: 145, base: 2424, rate: 167 },
      { from: 145, to: 161, base: 9271, rate: 274 },
      { from: 161, to: Infinity, base: 13655, rate: 549 },
    ],
  },
  {
    key: "2025",
    label: "2025",
    start: "2025-01-01",
    end: "2025-12-31",
    co2Mode: "WLTP",
    dieselThreshold: 70,
    dieselRate: 109.87,
    brackets: [
      { from: 0, to: 79, base: 667, rate: 2 },
      { from: 79, to: 101, base: 825, rate: 79 },
      { from: 101, to: 141, base: 2563, rate: 173 },
      { from: 141, to: 157, base: 9483, rate: 284 },
      { from: 157, to: Infinity, base: 14027, rate: 568 },
    ],
  },
  {
    key: "2026",
    label: "2026",
    start: "2026-01-01",
    end: "2026-12-31",
    co2Mode: "WLTP",
    dieselThreshold: 69,
    dieselRate: 114.83,
    brackets: [
      { from: 0, to: 77, base: 687, rate: 2 },
      { from: 77, to: 100, base: 841, rate: 82 },
      { from: 100, to: 139, base: 2727, rate: 181 },
      { from: 139, to: 155, base: 9786, rate: 297 },
      { from: 155, to: Infinity, base: 14538, rate: 594 },
    ],
  },
];

const FORFAIT_ROWS = [
  { lowerMonths: 0, upperMonths: 1, basePct: 0, monthlyPct: 12 },
  { lowerMonths: 1, upperMonths: 3, basePct: 12, monthlyPct: 4 },
  { lowerMonths: 3, upperMonths: 5, basePct: 20, monthlyPct: 3.5 },
  { lowerMonths: 5, upperMonths: 9, basePct: 27, monthlyPct: 1.5 },
  { lowerMonths: 9, upperMonths: 18, basePct: 33, monthlyPct: 1 },
  { lowerMonths: 18, upperMonths: 30, basePct: 42, monthlyPct: 0.75 },
  { lowerMonths: 30, upperMonths: 42, basePct: 51, monthlyPct: 0.5 },
  { lowerMonths: 42, upperMonths: 54, basePct: 57, monthlyPct: 0.42 },
  { lowerMonths: 54, upperMonths: 66, basePct: 62, monthlyPct: 0.42 },
  { lowerMonths: 66, upperMonths: 78, basePct: 67, monthlyPct: 0.42 },
  { lowerMonths: 78, upperMonths: 90, basePct: 72, monthlyPct: 0.25 },
  { lowerMonths: 90, upperMonths: 102, basePct: 75, monthlyPct: 0.25 },
  { lowerMonths: 102, upperMonths: 114, basePct: 78, monthlyPct: 0.25 },
  { lowerMonths: 114, upperMonths: Infinity, basePct: 81, monthlyPct: 0.19 },
] as const;

const RDW_CO2_FIELDS = [
  { key: "co2_uitstoot_gecombineerd", label: "CO2 NEDC" },
  { key: "emissie_co2_gecombineerd_wltp", label: "CO2 WLTP" },
  { key: "emis_co2_gewogen_gecombineerd_wltp", label: "CO2 WLTP PHEV" },
] as const;

const LOGO_SRC = "/logo-black.png";

export default function App() {
  const [fuelType, setFuelType] = useState<FuelType>("benzine");
  const [firstAdmissionDate, setFirstAdmissionDate] = useState("");
  const [rdwApprovalDate, setRdwApprovalDate] = useState(TODAY_STR);
  const [kenteken, setKenteken] = useState("");
  const [co2, setCo2] = useState("");
  const [lookupState, setLookupState] = useState<{
    status: "idle" | "loading" | "success" | "error";
    message: string;
  }>({ status: "idle", message: "" });
  const [lookupDebug, setLookupDebug] = useState<LookupDebug | null>(null);
  const [lookupOptions, setLookupOptions] = useState<LookupOption[]>([]);
  const [showDebug, setShowDebug] = useState(false);

  const result = useMemo(
    () => calculateResult({ fuelType, firstAdmissionDate, rdwApprovalDate, co2 }),
    [fuelType, firstAdmissionDate, rdwApprovalDate, co2],
  );

  async function handleKentekenLookup() {
    const normalized = normalizeKenteken(kenteken);
    if (!normalized) {
      setLookupDebug(null);
      setLookupOptions([]);
      setLookupState({ status: "error", message: "Vul een kenteken in om CO2 op te halen." });
      return;
    }

    setLookupDebug(null);
    setLookupOptions([]);
    setLookupState({ status: "loading", message: "CO2-waarden worden opgehaald uit RDW..." });

    try {
      const lookup = await fetchCo2ByKenteken({ kenteken: normalized });
      setLookupDebug(lookup.debug);
      setLookupOptions(lookup.options);

      if (!lookup.options.length) {
        setLookupState({
          status: "error",
          message:
            "Geen bruikbare CO2-waarden gevonden in de drie RDW-kolommen. Controleer de debug-output of vul handmatig een vergelijkbare CO2-waarde in.",
        });
        return;
      }

      setLookupState({
        status: "success",
        message: "Kies hieronder welke RDW CO2-waarde je wilt overnemen in het CO2-veld.",
      });
    } catch (error) {
      setLookupDebug({ kenteken: normalized, fatalError: String(error), requests: [] });
      setLookupOptions([]);
      setLookupState({
        status: "error",
        message: "RDW-lookup mislukt. Probeer het opnieuw of vul de CO2-waarde handmatig in.",
      });
    }
  }

  function handleUseLookupValue(option: LookupOption) {
    setCo2(String(option.value));
    setLookupState({
      status: "success",
      message: `${option.label} (${option.value} gr/km) is overgenomen in het CO2-veld.`,
    });
  }

  return (
    <div className="page-shell">
      <div className="page-wrap">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="layout"
        >
          <CardBox>
            <CardHeaderBox>
              <div className="logo-wrap">
                <img src={LOGO_SRC} alt="Logo" className="logo" />
              </div>
              <h1 className="main-title">Rest BPM calculator</h1>
              <p className="main-subtitle">
                Forfaitaire afschrijvingstabel voor import personenauto&apos;s. De app vergelijkt automatisch het laagste ondersteunde bruto BPM-tarief tussen datum eerste toelating en datum RDW-goedkeuring.
              </p>
            </CardHeaderBox>

            <CardContentBox>
              <FieldBlock icon={<Fuel className="icon-sm" />} label="Type brandstof">
                <select className="input" value={fuelType} onChange={(e) => setFuelType(e.target.value as FuelType)}>
                  <option value="benzine">Benzine</option>
                  <option value="diesel">Diesel</option>
                </select>
              </FieldBlock>

              <FieldBlock icon={<CalendarDays className="icon-sm" />} label="Datum eerste toelating">
                <input
                  type="date"
                  value={firstAdmissionDate}
                  onChange={(e) => setFirstAdmissionDate(e.target.value)}
                  className="input"
                />
              </FieldBlock>

              <FieldBlock icon={<CalendarDays className="icon-sm" />} label="Datum RDW goedkeuring">
                <input
                  type="date"
                  value={rdwApprovalDate}
                  onChange={(e) => setRdwApprovalDate(e.target.value)}
                  className="input"
                />
              </FieldBlock>

              <FieldBlock icon={<Search className="icon-sm" />} label="Kenteken vergelijkbare NL-auto">
                <div className="lookup-row">
                  <input
                    type="text"
                    placeholder="Bijv. HLX63G"
                    value={kenteken}
                    onChange={(e) => setKenteken(normalizeKenteken(e.target.value))}
                    className="input"
                  />
                  <button type="button" onClick={handleKentekenLookup} className="button-primary">
                    CO2 ophalen
                  </button>
                </div>

                {lookupState.status !== "idle" ? (
                  <div className={`status-box ${lookupState.status}`}>{lookupState.message}</div>
                ) : null}

                {lookupOptions.length > 0 ? (
                  <div className="options-list">
                    {lookupOptions.map((option) => (
                      <div key={option.id} className="option-card">
                        <div>
                          <div className="option-title">{option.label}</div>
                          <div className="option-value">{option.value} gr/km</div>
                          <div className="option-meta">Kolom: {option.key} · Row {option.rowIndex + 1}</div>
                        </div>
                        <button type="button" onClick={() => handleUseLookupValue(option)} className="button-primary">
                          Gebruik deze waarde
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </FieldBlock>

              <FieldBlock icon={<Car className="icon-sm" />} label="CO2-waarde (NEDC/WLTP, gr/km)">
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  placeholder="Bijv. 140"
                  value={co2}
                  onChange={(e) => setCo2(e.target.value)}
                  className="input"
                />
              </FieldBlock>
            </CardContentBox>
          </CardBox>

          <div className="results-column">
            {result.state === "error" ? (
              <AlertBox>
                <AlertTriangle className="icon-sm" />
                <div>
                  <div className="alert-title">Invoer controleren</div>
                  <div className="alert-description">{result.message}</div>
                </div>
              </AlertBox>
            ) : null}

            {result.state === "ok" ? (
              <>
                <div className="metrics-grid">
                  <MetricCard title="Forfaitaire afschrijving" value={`${formatPct(result.depreciationPct)}%`} subtitle={`${result.totalMonths} maanden volgens tabel`} />
                  <MetricCard title="Gunstigste bruto BPM" value={formatEuro(result.bestGrossBpm)} subtitle={`Tarief ${result.bestTariff.label}`} />
                  <MetricCard title="Rest BPM" value={formatEuro(result.netBpm)} subtitle="Na forfaitaire afschrijving" emphasis />
                  <MetricCard title="Geschatte rest BPM" value={formatEuro(result.estimatedTaxationBpm)} subtitle={`Na taxatie (${formatTaxationAdjustmentLabel(result.taxationReductionPct)})`} />
                </div>

                <CardBox>
                  <CardHeaderBox>
                    <h2 className="section-title">Samenvatting berekening</h2>
                  </CardHeaderBox>
                  <CardContentBox>
                    <div className="pill-grid">
                      <SummaryPill label="Brandstof" value={capitalize(fuelType)} />
                      <SummaryPill label="DET" value={formatDateNl(result.firstAdmissionDate)} />
                      <SummaryPill label="RDW" value={formatDateNl(result.rdwApprovalDate)} />
                      <SummaryPill label={`CO2 (${result.co2Mode})`} value={`${result.co2} gr/km`} />
                    </div>
                    <hr className="separator" />
                    <div className="detail-grid">
                      <DetailLine label="Tabelmaanden" value={String(result.totalMonths)} />
                      <DetailLine label="Afschrijving" value={`${formatPct(result.depreciationPct)}%`} />
                      <DetailLine label="CO2-basis" value={result.co2Mode} />
                      <DetailLine label="Tarieftype" value={result.tariffType} />
                      <DetailLine label="Bruto BPM" value={formatEuro(result.bestGrossBpm)} />
                      <DetailLine label="Rest BPM" value={formatEuro(result.netBpm)} />
                    </div>
                  </CardContentBox>
                </CardBox>

                {showDebug && lookupDebug ? (
                  <CardBox>
                    <CardHeaderBox>
                      <h2 className="section-title">RDW lookup debug</h2>
                    </CardHeaderBox>
                    <CardContentBox>
                      <div className="detail-grid debug-top-grid">
                        <DetailLine label="Kenteken" value={lookupDebug.kenteken || "-"} />
                        <DetailLine label="Dataset" value={lookupDebug.dataset || "-"} />
                        <DetailLine label="Rows gevonden" value={String(lookupDebug.rowCount || 0)} />
                        <DetailLine label="Beschikbare opties" value={String(lookupDebug.optionCount || 0)} />
                      </div>
                      {lookupDebug.fatalError ? (
                        <AlertBox>
                          <AlertTriangle className="icon-sm" />
                          <div>
                            <div className="alert-title">Fatale fout</div>
                            <div className="alert-description">{lookupDebug.fatalError}</div>
                          </div>
                        </AlertBox>
                      ) : null}
                      <div className="debug-list">
                        {lookupDebug.requests?.map((request, index) => (
                          <div key={index} className="debug-card">
                            <pre className="debug-pre">{JSON.stringify(request, null, 2)}</pre>
                          </div>
                        ))}
                      </div>
                    </CardContentBox>
                  </CardBox>
                ) : null}

                <CardBox>
                  <CardHeaderBox>
                    <h2 className="section-title">Vergelijking ondersteunde tariefjaren</h2>
                  </CardHeaderBox>
                  <CardContentBox>
                    <div className="table-wrap">
                      <div className="table-head table-row">
                        <div>Tarief</div>
                        <div className="desktop-only">Periode</div>
                        <div className="align-right">CO2-basis</div>
                        <div className="align-right">Tarieftype</div>
                        <div className="align-right">Basis BPM</div>
                        <div className="align-right">Dieseltoeslag</div>
                        <div className="align-right">Bruto BPM</div>
                      </div>
                      {result.candidates.map((item) => {
                        const isBest = item.key === result.bestTariff.key;
                        return (
                          <div key={item.key} className={`table-row ${isBest ? "best-row" : ""}`}>
                            <div className="row-title">
                              {isBest ? <CheckCircle2 className="icon-sm" /> : null}
                              {item.label}
                            </div>
                            <div className="desktop-only">{item.period}</div>
                            <div className="align-right">{item.co2Mode}</div>
                            <div className="align-right">{item.tariffType}</div>
                            <div className="align-right">{formatEuro(item.baseBpm)}</div>
                            <div className="align-right">{formatEuro(item.dieselSurcharge)}</div>
                            <div className="align-right strong">{formatEuro(item.grossBpm)}</div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContentBox>
                </CardBox>
              </>
            ) : null}

            {result.state === "idle" ? (
              <CardBox>
                <CardContentBox>
                  <div className="empty-state">
                    <div className="empty-icon-wrap">
                      <Calculator className="icon-lg" />
                    </div>
                    <h2 className="empty-title">Vul de gegevens links in</h2>
                    <p className="empty-text">
                      De app berekent automatisch het forfaitaire afschrijvingspercentage, vergelijkt de ondersteunde historische BPM-tarieven tussen DET en RDW-datum en toont daarna de rest BPM.
                    </p>
                  </div>
                </CardContentBox>
              </CardBox>
            ) : null}
          </div>
        </motion.div>

        <div className="footer-actions">
          <button type="button" onClick={() => setShowDebug((prev) => !prev)} className="button-secondary">
            {showDebug ? "Debug verbergen" : "Debug tonen"}
          </button>
        </div>
      </div>
    </div>
  );
}

async function fetchCo2ByKenteken({ kenteken }: { kenteken: string }) {
  const source = {
    dataset: "8ys7-d773",
    url: `https://opendata.rdw.nl/resource/8ys7-d773.json?kenteken=${kenteken}`,
  };

  const debug: LookupDebug = {
    kenteken,
    dataset: source.dataset,
    rowCount: 0,
    optionCount: 0,
    requests: [],
  };

  const requestDebug: LookupRequestDebug = {
    dataset: source.dataset,
    url: source.url,
    status: null,
    rowCount: 0,
    checkedFields: RDW_CO2_FIELDS.map((field) => field.key),
    availableValues: {},
    foundOptions: [],
    note: null,
  };

  try {
    const response = await fetch(source.url);
    requestDebug.status = response.status;

    if (!response.ok) {
      requestDebug.note = "HTTP fout";
      debug.requests?.push(requestDebug);
      return { options: [] as LookupOption[], debug };
    }

    const rows: unknown = await response.json();
    requestDebug.rowCount = Array.isArray(rows) ? rows.length : 0;
    debug.rowCount = requestDebug.rowCount;

    if (!Array.isArray(rows) || rows.length === 0) {
      requestDebug.note = "Geen rows gevonden";
      debug.requests?.push(requestDebug);
      return { options: [] as LookupOption[], debug };
    }

    const options: LookupOption[] = [];
    const seen = new Set<string>();

    RDW_CO2_FIELDS.forEach((field) => {
      requestDebug.availableValues[field.key] = [];
    });

    rows.forEach((row, rowIndex) => {
      const typedRow = row as Record<string, unknown>;
      RDW_CO2_FIELDS.forEach((field) => {
        const raw = typedRow[field.key] ?? null;
        requestDebug.availableValues[field.key].push(raw);

        if (raw === null || raw === undefined || raw === "") {
          return;
        }

        const parsed = Number(String(raw).replace(",", "."));
        if (Number.isNaN(parsed)) {
          return;
        }

        const uniqueId = `${field.key}-${parsed}`;
        if (seen.has(uniqueId)) {
          return;
        }

        seen.add(uniqueId);
        options.push({
          id: uniqueId,
          key: field.key,
          label: field.label,
          value: parsed,
          rowIndex,
        });
      });
    });

    requestDebug.foundOptions = options;
    requestDebug.note = options.length
      ? "Een of meer bruikbare CO2-waarden gevonden"
      : "Geen bruikbare CO2-waarden gevonden in de drie kolommen";

    debug.optionCount = options.length;
    debug.requests?.push(requestDebug);

    return { options, debug };
  } catch (error) {
    requestDebug.note = `Fetch/json fout: ${String(error)}`;
    debug.requests?.push(requestDebug);
    return { options: [] as LookupOption[], debug };
  }
}

type CalcParams = {
  fuelType: FuelType;
  firstAdmissionDate: string;
  rdwApprovalDate: string;
  co2: string;
};

function calculateResult({ fuelType, firstAdmissionDate, rdwApprovalDate, co2 }: CalcParams): CalcResult {
  if (!firstAdmissionDate && co2 === "") {
    return { state: "idle" };
  }

  const messages: string[] = [];
  if (!firstAdmissionDate) messages.push("Vul een datum eerste toelating in.");
  if (!rdwApprovalDate) messages.push("Vul een datum RDW goedkeuring in.");
  if (co2 === "" || Number.isNaN(Number(co2))) messages.push("Vul een geldige CO2-waarde in.");

  if (messages.length) {
    return { state: "error", message: messages.join("\n") };
  }

  const det = parseDate(firstAdmissionDate);
  const rdw = parseDate(rdwApprovalDate);
  const co2Value = Number(co2);

  if (!det || !rdw) {
    return { state: "error", message: "Een of meer datums zijn ongeldig." };
  }

  if (rdw < det) {
    return {
      state: "error",
      message: "De datum RDW goedkeuring mag niet vóór de datum eerste toelating liggen.",
    };
  }

  if (co2Value < 0) {
    return { state: "error", message: "De CO2-waarde kan niet negatief zijn." };
  }

  const minimumDate = parseDate("2016-01-01");
  if (!minimumDate || det < minimumDate) {
    return {
      state: "error",
      message: "Deze versie ondersteunt reguliere personenauto's vanaf 1 januari 2016.",
    };
  }

  const applicableTariffs = TARIFFS.filter((tariff) => {
    const start = parseDate(tariff.start);
    const end = parseDate(tariff.end);
    return start && end ? !(end < det || start > rdw) : false;
  });

  if (!applicableTariffs.length) {
    return {
      state: "error",
      message: "Er is geen ondersteund tarief gevonden tussen de opgegeven DET en RDW-datum.",
    };
  }

  const totalMonths = countTableMonths(det, rdw);
  const depreciationPct = calculateForfaitPercentage(totalMonths);

  const candidates = applicableTariffs.map((tariff) => {
    const baseBpm = calculateBaseBpm(co2Value, tariff.brackets);
    const dieselSurcharge =
      fuelType === "diesel"
        ? calculateDieselSurcharge(co2Value, tariff.dieselThreshold, tariff.dieselRate)
        : 0;
    const grossBpm = roundMoney(baseBpm + dieselSurcharge);

    return {
      key: tariff.key,
      label: tariff.label,
      period: `${formatDateNl(tariff.start)} – ${formatDateNl(tariff.end)}`,
      co2Mode: tariff.co2Mode,
      tariffType: "Regulier",
      baseBpm,
      dieselSurcharge,
      grossBpm,
    };
  });

  const bestCandidate = candidates.reduce((best, candidate) =>
    candidate.grossBpm < best.grossBpm ? candidate : best,
  );
  const bestTariff = applicableTariffs.find((t) => t.key === bestCandidate.key) || applicableTariffs[0];
  const netBpm = roundMoney(bestCandidate.grossBpm * (1 - depreciationPct / 100));
  const taxationReductionPct = getTaxationReductionPct(co2Value);
  const estimatedTaxationBpm = roundMoney(netBpm * (1 - taxationReductionPct / 100));

  return {
    state: "ok",
    fuelType,
    co2: co2Value,
    co2Mode: bestTariff.co2Mode,
    tariffType: bestCandidate.tariffType,
    firstAdmissionDate,
    rdwApprovalDate,
    totalMonths,
    depreciationPct,
    bestTariff,
    bestGrossBpm: bestCandidate.grossBpm,
    netBpm,
    taxationReductionPct,
    estimatedTaxationBpm,
    candidates,
  };
}

function calculateBaseBpm(co2: number, brackets: TariffBracket[]) {
  const bracket = brackets.find((b) => co2 < b.to || b.to === Infinity);
  if (!bracket) return 0;
  return roundMoney(bracket.base + (co2 - bracket.from) * bracket.rate);
}

function calculateDieselSurcharge(co2: number, threshold: number, rate: number) {
  if (co2 <= threshold) return 0;
  return roundMoney((co2 - threshold) * rate);
}

function calculateForfaitPercentage(totalMonths: number) {
  const row = FORFAIT_ROWS.find((r) => totalMonths <= r.upperMonths);
  if (!row) return 0;
  return roundPct(row.basePct + (totalMonths - row.lowerMonths) * row.monthlyPct);
}

function countTableMonths(start: Date, end: Date) {
  if (sameDay(start, end)) return 0;

  let months = 0;
  while (months < 500) {
    const probe = addMonthsTable(start, months);
    if (end <= probe) return months;
    months += 1;
  }

  return months;
}

function addMonthsTable(date: Date, monthsToAdd: number) {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  const targetMonthIndex = m + monthsToAdd;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const targetDays = daysInMonth(targetYear, targetMonth);
  const useDay = isLastDayOfMonth(date) ? targetDays : Math.min(d, targetDays);
  return new Date(targetYear, targetMonth, useDay);
}

function parseDate(value: string) {
  const [y, m, d] = String(value).split("-").map(Number);
  if (!y || !m || !d) return null;

  const parsed = new Date(y, m - 1, d);
  if (parsed.getFullYear() !== y || parsed.getMonth() !== m - 1 || parsed.getDate() !== d) {
    return null;
  }

  return parsed;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function daysInMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function isLastDayOfMonth(date: Date) {
  return date.getDate() === daysInMonth(date.getFullYear(), date.getMonth());
}

function formatDateForInput(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateNl(value: string | Date) {
  const date = typeof value === "string" ? parseDate(value) : value;
  if (!date) return "-";
  return new Intl.DateTimeFormat("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function formatEuro(value: number) {
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(value || 0);
}

function formatPct(value: number) {
  return new Intl.NumberFormat("nl-NL", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundPct(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizeKenteken(value: string) {
  return String(value || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function capitalize(value: string) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function getTaxationReductionPct(co2: number) {
  if (co2 < 100) return 0;
  if (co2 < 140) return 60;
  if (co2 < 160) return 45;
  if (co2 < 190) return 30;
  if (co2 < 230) return 25;
  if (co2 < 260) return 10;
  return 0;
}

function formatTaxationAdjustmentLabel(pct: number) {
  return pct === 0 ? "0%" : `-${formatPct(pct)}%`;
}

function CardBox({ children }: { children: React.ReactNode }) {
  return <div className="card-box">{children}</div>;
}

function CardHeaderBox({ children }: { children: React.ReactNode }) {
  return <div className="card-header-box">{children}</div>;
}

function CardContentBox({ children }: { children: React.ReactNode }) {
  return <div className="card-content-box">{children}</div>;
}

function AlertBox({ children }: { children: React.ReactNode }) {
  return <div className="alert-box">{children}</div>;
}

function FieldBlock({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="field-block">
      <label className="field-label">
        {icon}
        <span>{label}</span>
      </label>
      {children}
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  emphasis = false,
}: {
  title: string;
  value: string;
  subtitle: string;
  emphasis?: boolean;
}) {
  return (
    <div className={`metric-card ${emphasis ? "metric-card-emphasis" : ""}`}>
      <div className="metric-title">{title}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-subtitle">{subtitle}</div>
    </div>
  );
}

function SummaryPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-pill">
      <div className="summary-label">{label}</div>
      <div className="summary-value">{value}</div>
    </div>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="detail-line">
      <div className="detail-label">{label}</div>
      <div className="detail-value">{value}</div>
    </div>
  );
}

function runSelfTests() {
  const tests = [
    { name: "parseDate rejects invalid date", pass: parseDate("2024-02-31") === null },
    { name: "normalizeKenteken removes separators", pass: normalizeKenteken("hl-x63-g") === "HLX63G" },
    { name: "diesel surcharge is zero at threshold", pass: calculateDieselSurcharge(71, 71, 106.07) === 0 },
    { name: "rdw fields include NEDC", pass: RDW_CO2_FIELDS.some((field) => field.key === "co2_uitstoot_gecombineerd") },
    { name: "rdw fields include WLTP", pass: RDW_CO2_FIELDS.some((field) => field.key === "emissie_co2_gecombineerd_wltp") },
    { name: "rdw fields include WLTP phev", pass: RDW_CO2_FIELDS.some((field) => field.key === "emis_co2_gewogen_gecombineerd_wltp") },
    { name: "taxation reduction 120g is 60", pass: getTaxationReductionPct(120) === 60 },
    { name: "taxation reduction 150g is 45", pass: getTaxationReductionPct(150) === 45 },
    { name: "taxation reduction 175g is 30", pass: getTaxationReductionPct(175) === 30 },
    { name: "taxation reduction 220g is 25", pass: getTaxationReductionPct(220) === 25 },
    { name: "taxation reduction 240g is 10", pass: getTaxationReductionPct(240) === 10 },
    { name: "taxation reduction 300g is 0", pass: getTaxationReductionPct(300) === 0 },
    { name: "same day gives zero table months", pass: countTableMonths(parseDate("2024-01-01")!, parseDate("2024-01-01")!) === 0 },
    {
      name: "result becomes error for DET before 2016",
      pass:
        calculateResult({
          fuelType: "benzine",
          firstAdmissionDate: "2015-12-31",
          rdwApprovalDate: "2024-01-01",
          co2: "100",
        }).state === "error",
    },
    {
      name: "missing required fields returns idle state",
      pass:
        calculateResult({
          fuelType: "benzine",
          firstAdmissionDate: "",
          rdwApprovalDate: TODAY_STR,
          co2: "",
        }).state === "idle",
    },
    {
      name: "multiple validation messages are joined with newline",
      pass: (() => {
        const result = calculateResult({
          fuelType: "benzine",
          firstAdmissionDate: "",
          rdwApprovalDate: "",
          co2: "abc",
        });
        return (
          result.state === "error" &&
          result.message === "Vul een datum eerste toelating in.\nVul een datum RDW goedkeuring in.\nVul een geldige CO2-waarde in."
        );
      })(),
    },
    { name: "all three RDW fields are unique", pass: new Set(RDW_CO2_FIELDS.map((field) => field.key)).size === 3 },
    { name: "dedupe key logic works for same field and value", pass: `${RDW_CO2_FIELDS[0].key}-${123}` === "co2_uitstoot_gecombineerd-123" },
  ];

  const failed = tests.filter((test) => !test.pass);
  if (failed.length > 0) {
    console.error("Self-tests failed:", failed.map((test) => test.name));
  }
}

runSelfTests();