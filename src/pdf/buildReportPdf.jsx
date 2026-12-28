/* eslint-disable react-refresh/only-export-components -- this file is loaded on demand and only exports a builder function */
// Builds the diet report as a real, vector PDF (selectable text, no screenshots, no print dialog).
// Loaded on demand (dynamic import) so the PDF engine is not part of the normal page bundle.
import { Document, Page, View, Text, Image, Svg, Path, Font, StyleSheet, pdf } from '@react-pdf/renderer'
import { BRAND } from '../lib/brand.js'
import { OPTIONS, goalText } from '../lib/assessment.js'
import { CONDITION_LABELS } from '../lib/metabolic.js'
import { SLOT_LABELS, SLOT_ORDER, formatDateTime } from '../lib/reports.js'

Font.registerHyphenationCallback((w) => [w]) // never split words with hyphens

const C = {
  green: '#178a47', dark: '#0b3d22', ink: '#12261a', text: '#3f4f45', muted: '#6b7a71',
  soft: '#f3f9f5', line: '#dfeae3', warnBg: '#fff7e6', warnLine: '#f0d79b',
  protein: '#178a47', carbs: '#e0a43a', fat: '#3b8ea5',
}
const SLOT_COLORS = { breakfast: '#e0a43a', mid_morning_snack: '#8bc34a', lunch: '#178a47', evening_snack: '#3b8ea5', dinner: '#5b6fc7', bedtime_snack: '#9a6fc7' }

// The built-in PDF fonts only cover Latin text. Map/strip anything else so no broken glyphs appear.
const REPLACE = { '\u20b9': 'Rs ', '\u2265': '>=', '\u2264': '<=', '\u2192': '->', '\u2248': '~', '\u2212': '-', '\u00a0': ' ', '\u2009': ' ', '\u200b': '' }
const REPLACE_RE = new RegExp(`[${Object.keys(REPLACE).join('')}]`, 'g')
const t = (v) => {
  if (v === null || v === undefined) return ''
  return String(v)
    .replace(REPLACE_RE, (c) => REPLACE[c])
    .replace(/[^\n\u0020-\u007e\u00a1-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/g, '')
}

const label = (list, v) => list.find((o) => o[0] === v)?.[1] || ''

const s = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 9.5, color: C.text, paddingTop: 62, paddingBottom: 56, paddingHorizontal: 36 },
  // fixed header / footer (every page)
  header: { position: 'absolute', top: 20, left: 36, right: 36, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 7, borderBottomWidth: 1, borderBottomColor: C.line },
  hBrand: { flexDirection: 'row', alignItems: 'center' },
  hLogo: { width: 18, height: 18, marginRight: 6 },
  hName: { fontFamily: 'Helvetica-Bold', fontSize: 11, color: C.green },
  hRight: { fontSize: 8, color: C.muted },
  footer: { position: 'absolute', bottom: 20, left: 36, right: 36, flexDirection: 'row', justifyContent: 'space-between', paddingTop: 7, borderTopWidth: 1, borderTopColor: C.line, fontSize: 8, color: C.muted },
  fCredit: { fontFamily: 'Helvetica-Bold', color: C.dark, fontSize: 8 },
  fPage: { fontSize: 8, color: C.muted },
  // hero
  hero: { backgroundColor: C.dark, borderRadius: 10, padding: 18, marginBottom: 12, color: '#fff' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  heroDateSmall: { fontSize: 7.5, color: '#a9d8bb', textAlign: 'right' },
  heroDate: { fontFamily: 'Helvetica-Bold', fontSize: 9, color: '#fff', textAlign: 'right' },
  kicker: { fontSize: 8, letterSpacing: 1.5, color: '#7fdca3' },
  heroName: { fontFamily: 'Helvetica-Bold', fontSize: 24, color: '#fff', marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { fontSize: 8.5, color: '#fff', backgroundColor: '#1f6b43', borderRadius: 10, paddingVertical: 3, paddingHorizontal: 9, marginRight: 6, marginBottom: 4 },
  // warn
  warn: { backgroundColor: C.warnBg, borderWidth: 1, borderColor: C.warnLine, borderRadius: 8, padding: 10, marginBottom: 12, color: '#6b4e0a' },
  bold: { fontFamily: 'Helvetica-Bold' },
  // kpis
  kpis: { flexDirection: 'row', marginBottom: 12 },
  kpi: { flex: 1, backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 8, marginRight: 6 },
  kpiLast: { marginRight: 0 },
  kpiLabel: { fontSize: 7.5, color: C.muted, marginBottom: 3 },
  kpiVal: { fontFamily: 'Helvetica-Bold', fontSize: 17, color: C.dark },
  kpiUnit: { fontSize: 7.5, color: C.muted },
  // cards / charts
  row2: { flexDirection: 'row', marginBottom: 12 },
  card: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 10 },
  cardGap: { marginRight: 8 },
  cardTitle: { fontFamily: 'Helvetica-Bold', fontSize: 9.5, color: C.ink, marginBottom: 8 },
  donutRow: { flexDirection: 'row', alignItems: 'center' },
  donutBox: { width: 92, height: 92, marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  donutCenter: { position: 'absolute', top: 0, left: 0, width: 92, height: 92, alignItems: 'center', justifyContent: 'center' },
  donutNum: { fontFamily: 'Helvetica-Bold', fontSize: 14, color: C.dark },
  donutUnit: { fontSize: 6.5, color: C.muted },
  legendRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  legendName: { flex: 1 },
  legendVal: { fontFamily: 'Helvetica-Bold', color: C.ink, width: 34, textAlign: 'right' },
  legendPct: { width: 28, textAlign: 'right', color: C.muted },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  barLabel: { width: 70, fontSize: 8 },
  barTrack: { flex: 1, height: 8, backgroundColor: '#e8f0ea', borderRadius: 4, marginHorizontal: 5 },
  barFill: { height: 8, borderRadius: 4 },
  barVal: { width: 24, textAlign: 'right', fontFamily: 'Helvetica-Bold', color: C.ink, fontSize: 8 },
  // sections
  section: { marginBottom: 12 },
  secHead: { flexDirection: 'row', alignItems: 'center', paddingBottom: 5, marginBottom: 8, borderBottomWidth: 1.5, borderBottomColor: C.green },
  secNum: { width: 18, height: 18, borderRadius: 9, backgroundColor: C.green, color: '#fff', fontFamily: 'Helvetica-Bold', fontSize: 9, textAlign: 'center', paddingTop: 4, marginRight: 8 },
  secTitle: { fontFamily: 'Helvetica-Bold', fontSize: 12, color: C.ink },
  lead: { fontSize: 10, color: C.ink, marginBottom: 8, lineHeight: 1.4 },
  kvWrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  kv: { width: '50%', flexDirection: 'row', paddingVertical: 3, paddingRight: 8, borderBottomWidth: 0.5, borderBottomColor: C.line },
  kvK: { width: 78, color: C.muted },
  kvV: { flex: 1, fontFamily: 'Helvetica-Bold', color: C.ink },
  metrics: { flexDirection: 'row', marginTop: 6, marginBottom: 8 },
  metric: { flex: 1, backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 8, marginRight: 6 },
  metricAccent: { backgroundColor: '#e6f5ec', borderColor: C.green },
  metricLabel: { fontSize: 7.5, color: C.muted },
  metricVal: { fontFamily: 'Helvetica-Bold', fontSize: 15, color: C.dark, marginVertical: 2 },
  metricSub: { fontSize: 7.5, color: C.muted },
  bmiTrack: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' },
  bmiMarker: { position: 'absolute', top: -3, width: 4, height: 14, backgroundColor: C.ink, borderRadius: 2 },
  bmiLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3, fontSize: 7, color: C.muted },
  note: { fontSize: 8, color: C.muted, marginTop: 5, lineHeight: 1.4 },
  // tables
  table: { borderWidth: 1, borderColor: C.line, borderRadius: 6, overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 5, paddingHorizontal: 6, alignItems: 'center' },
  trHead: { backgroundColor: C.dark },
  th: { fontFamily: 'Helvetica-Bold', color: '#fff', fontSize: 8.5 },
  trTotal: { backgroundColor: '#e6f5ec', borderBottomWidth: 0 },
  // meals
  mealGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  meal: { width: '49%', borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 9, marginBottom: 8 },
  mealHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 5 },
  mealTitle: { fontFamily: 'Helvetica-Bold', fontSize: 10.5, color: C.ink },
  mealTime: { fontSize: 8, color: C.muted },
  mealKcal: { fontFamily: 'Helvetica-Bold', fontSize: 12, color: C.dark },
  item: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, borderTopWidth: 0.5, borderTopColor: C.line },
  itemFood: { flex: 1, paddingRight: 6 },
  itemQty: { color: C.muted, maxWidth: 80, textAlign: 'right' },
  mealMacros: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5, paddingTop: 5, borderTopWidth: 0.5, borderTopColor: C.line, fontSize: 8 },
  mealNote: { fontSize: 8, color: C.muted, marginTop: 4, lineHeight: 1.4 },
  callout: { backgroundColor: '#e8f4fb', borderLeftWidth: 3, borderLeftColor: C.fat, padding: 9, borderRadius: 4 },
  twoCol: { flexDirection: 'row' },
  col: { flex: 1, borderWidth: 1, borderRadius: 8, padding: 9 },
  colGood: { borderColor: '#b8e0c7', backgroundColor: '#f1faf4', marginRight: 8 },
  colLimit: { borderColor: '#f0d2c5', backgroundColor: '#fff6f2' },
  colTitle: { fontFamily: 'Helvetica-Bold', fontSize: 10, color: C.ink, marginBottom: 5 },
  li: { flexDirection: 'row', marginBottom: 3 },
  bullet: { width: 10, color: C.green },
  liText: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  disclaimer: { backgroundColor: C.warnBg, borderWidth: 1, borderColor: C.warnLine, borderRadius: 8, padding: 10, color: '#5a4310' },
  closing: { marginTop: 6, textAlign: 'center', fontSize: 8, color: C.muted },
})

const Bullets = ({ items, bulletColor }) => items.map((x, i) => (
  <View style={s.li} key={i} wrap={false}>
    <Text style={[s.bullet, bulletColor ? { color: bulletColor } : null]}>{'•'}</Text>
    <Text style={s.liText}>{x}</Text>
  </View>
))

const Section = ({ n, title, children, keep, ahead = 70 }) => (
  <View style={s.section} wrap={!keep}>
    <View style={s.secHead} minPresenceAhead={ahead}>
      <Text style={s.secNum}>{n}</Text>
      <Text style={s.secTitle}>{title}</Text>
    </View>
    {children}
  </View>
)

// A table row; cells are [text, flex, align?]
const Row = ({ cells, head, total, last }) => (
  <View style={[s.tr, head && s.trHead, total && s.trTotal, last && { borderBottomWidth: 0 }]} wrap={false}>
    {cells.map(([text, flex, align, color], i) => (
      <Text key={i} style={[{ flex, textAlign: align || 'left' }, head ? s.th : null, total ? { fontFamily: 'Helvetica-Bold', color: C.dark } : null, color ? { color } : null]}>{text}</Text>
    ))}
  </View>
)

// Donut chart drawn as vector arcs.
function Donut({ mt, kcal }) {
  const size = 92, cx = size / 2, cy = size / 2, r = 34, sw = 16
  const pt = (deg) => { const a = ((deg - 90) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] }
  const arc = (from, to) => {
    const [x1, y1] = pt(from), [x2, y2] = pt(Math.min(to, from + 359.9))
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`
  }
  let angle = 0
  const segs = [['protein', mt.protein_pct], ['carbs', mt.carbs_pct], ['fat', mt.fat_pct]].map(([k, pct]) => {
    const from = angle, to = angle + (pct / 100) * 360
    angle = to
    return <Path key={k} d={arc(from, to)} stroke={C[k]} strokeWidth={sw} fill="none" />
  })
  return (
    <View style={s.donutBox}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>{segs}</Svg>
      <View style={s.donutCenter}><Text style={s.donutNum}>{kcal}</Text><Text style={s.donutUnit}>kcal / day</Text></View>
    </View>
  )
}

function ReportDocument({ report, logoUrl }) {
  const d = report.diet_details_snapshot
  const g = report.generated_plan
  const est = g.estimates
  const plan = g.plan
  const mt = est.macro_targets
  const meals = [...plan.meals].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot))
  const goal = goalText(d)
  const avoid = [d.allergies, d.intolerances, d.foods_to_avoid, d.foods_disliked].filter(Boolean)
  const maxKcal = Math.max(...meals.map((m) => m.calories), 1)
  const bmiPos = Math.min(100, Math.max(0, ((est.bmi - 15) / 25) * 100))
  const kv = (k, v) => <View style={s.kv} key={k}><Text style={s.kvK}>{k}</Text><Text style={s.kvV}>{t(v)}</Text></View>

  return (
    <Document title={t(`FITGEN Diet Report - ${d.full_name || 'User'}`)} author="FITGEN" subject="Personalised diet report" creator="FITGEN">
      <Page size="A4" style={s.page}>
        {/* Header on every page (static, so the logo image loads) */}
        <View style={s.header} fixed>
          <View style={s.hBrand}><Image src={logoUrl} style={s.hLogo} /><Text style={s.hName}>{BRAND.name}</Text></View>
          <Text style={s.hRight}>{t(`Personalised Diet Report  |  ${d.full_name || ''}`)}</Text>
        </View>
        {/* Credit footer + page numbers on EVERY page */}
        <View style={s.footer} fixed>
          <Text style={s.fCredit}>{`${BRAND.name}  |  Contact: ${BRAND.contact} (${BRAND.contactNote})`}</Text>
          <Text style={s.fPage} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>

        {/* ---- Hero ---- */}
        <View style={s.hero} wrap={false}>
          <View style={s.heroTop}>
            <Text style={s.kicker}>PERSONALISED DIET REPORT</Text>
            <View><Text style={s.heroDateSmall}>Report generated</Text><Text style={s.heroDate}>{t(formatDateTime(report.created_at))}</Text></View>
          </View>
          <Text style={s.heroName}>{t(d.full_name || 'Your diet report')}</Text>
          <View style={s.chips}>
            {[label(OPTIONS.diet, d.dietary_preference), `Goal: ${goal}`, `${d.meals_per_day} meals / day`, label(OPTIONS.activity, d.activity_level)].map((c, i) => (
              <Text style={s.chip} key={i}>{t(c)}</Text>
            ))}
          </View>
        </View>

        {g.review?.needed && (
          <View style={s.warn} wrap={false}>
            <Text><Text style={s.bold}>Professional review recommended. </Text>{t(`Please have this plan reviewed by a qualified healthcare professional before following it (${g.review.reasons.join('; ')}).`)}</Text>
          </View>
        )}

        {/* ---- KPI strip ---- */}
        <View style={s.kpis} wrap={false}>
          {[
            ['Daily calories (est.)', est.calorie_target, 'kcal'],
            ['Protein', mt.protein_g, `g  |  ${mt.protein_pct}%`],
            ['Carbohydrates', mt.carbs_g, `g  |  ${mt.carbs_pct}%`],
            ['Fat', mt.fat_g, `g  |  ${mt.fat_pct}%`],
            ['Hydration', plan.hydration.daily_litres, 'litres'],
          ].map(([k, v, u], i, a) => (
            <View style={[s.kpi, i === a.length - 1 && s.kpiLast]} key={k}>
              <Text style={s.kpiLabel}>{k}</Text><Text style={s.kpiVal}>{t(v)}</Text><Text style={s.kpiUnit}>{u}</Text>
            </View>
          ))}
        </View>

        {/* ---- Charts ---- */}
        <View style={s.row2} wrap={false}>
          <View style={[s.card, s.cardGap]}>
            <Text style={s.cardTitle}>Where your calories come from</Text>
            <View style={s.donutRow}>
              <Donut mt={mt} kcal={est.calorie_target} />
              <View style={{ flex: 1 }}>
                {[['protein', 'Protein', mt.protein_g, mt.protein_pct], ['carbs', 'Carbs', mt.carbs_g, mt.carbs_pct], ['fat', 'Fat', mt.fat_g, mt.fat_pct]].map(([k, name, gm, pct]) => (
                  <View style={s.legendRow} key={k}>
                    <View style={[s.dot, { backgroundColor: C[k] }]} /><Text style={s.legendName}>{name}</Text>
                    <Text style={s.legendVal}>{gm} g</Text><Text style={s.legendPct}>{pct}%</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
          <View style={s.card}>
            <Text style={s.cardTitle}>Calories by meal (kcal)</Text>
            {meals.map((m) => (
              <View style={s.barRow} key={m.slot}>
                <Text style={s.barLabel}>{t(SLOT_LABELS[m.slot])}</Text>
                <View style={s.barTrack}><View style={[s.barFill, { width: `${(m.calories / maxKcal) * 100}%`, backgroundColor: SLOT_COLORS[m.slot] }]} /></View>
                <Text style={s.barVal}>{m.calories}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ---- 1 ---- */}
        <Section n="1" title="Personal profile summary">
          <Text style={s.lead}>{t(plan.overview)}</Text>
          <View style={s.kvWrap}>
            {[
              ['Name', d.full_name], ['Age', `${d.age} years`], ['Gender', label(OPTIONS.gender, d.gender)],
              ['Activity level', label(OPTIONS.activity, d.activity_level)], ['Diet', label(OPTIONS.diet, d.dietary_preference)], ['Fitness goal', goal],
              ...(d.health_conditions?.length ? [['Health notes', d.health_conditions.map((c) => CONDITION_LABELS[c]).join(', ')]] : []),
            ].map(([k, v]) => kv(k, v))}
          </View>
        </Section>

        {/* ---- 2 ---- */}
        <Section n="2" title="Body measurements & energy estimates">
          <View style={s.kvWrap}>
            {[
              ['Height', `${d.height_cm} cm`], ['Current weight', `${d.current_weight_kg} kg`], ['Target weight', `${d.target_weight_kg} kg`],
              ...(d.target_body_fat_pct != null ? [['Target body fat', `${d.target_body_fat_pct} %`]] : []),
              ...(d.body_fat_pct != null ? [['Body fat', `${d.body_fat_pct} %`]] : []),
              ...(d.muscle_mass_kg != null ? [['Muscle mass', `${d.muscle_mass_kg} kg`]] : []),
              ...(d.waist_cm != null ? [['Waist', `${d.waist_cm} cm`]] : []),
            ].map(([k, v]) => kv(k, v))}
          </View>
          <View wrap={false}>
          <View style={s.metrics}>
            {[
              ['BMI (estimate)', est.bmi, est.bmi_category],
              ['BMR (estimate)', `${est.bmr?.value} kcal`, est.bmr?.formula],
              ['TDEE (estimate)', `${est.tdee} kcal`, 'BMR x activity'],
              ['Daily calorie target', `${est.calorie_target} kcal`, `for "${goal}"`, true],
            ].map(([k, v, sub, accent], i, a) => (
              <View style={[s.metric, accent && s.metricAccent, i === a.length - 1 && s.kpiLast]} key={k}>
                <Text style={s.metricLabel}>{k}</Text><Text style={s.metricVal}>{t(v)}</Text><Text style={s.metricSub}>{t(sub)}</Text>
              </View>
            ))}
          </View>
          <View>
            <View style={s.bmiTrack}>
              {[['14%', '#5b9bd5'], ['26%', C.green], ['20%', C.carbs], ['40%', '#d9534f']].map(([w, bg]) => <View key={bg} style={{ width: w, backgroundColor: bg }} />)}
            </View>
            <View style={[s.bmiMarker, { left: `${bmiPos}%` }]} />
            <View style={s.bmiLabels}>{['15', '18.5', '25', '30', '40'].map((x) => <Text key={x}>{x}</Text>)}</View>
          </View>
          {est.calorie_note ? <Text style={s.note}>{t(est.calorie_note)}</Text> : null}
          <Text style={s.note}>BMI, BMR, TDEE and calories are estimates from general formulas and can differ from your real needs. BMI cannot tell muscle from fat.</Text>
          </View>
        </Section>

        {/* ---- 3 ---- */}
        <Section n="3" title="Macronutrient recommendations" keep>
          <View style={s.table}>
            <Row head cells={[['Nutrient', 2], ['Grams / day', 1.4, 'right'], ['Share of calories', 1.6, 'right'], ['Energy', 1.2, 'right']]} />
            <Row cells={[['Protein', 2], [`${mt.protein_g} g`, 1.4, 'right'], [`${mt.protein_pct}%`, 1.6, 'right'], [`${mt.protein_g * 4} kcal`, 1.2, 'right']]} />
            <Row cells={[['Carbohydrates', 2], [`${mt.carbs_g} g`, 1.4, 'right'], [`${mt.carbs_pct}%`, 1.6, 'right'], [`${mt.carbs_g * 4} kcal`, 1.2, 'right']]} />
            <Row last cells={[['Fat', 2], [`${mt.fat_g} g`, 1.4, 'right'], [`${mt.fat_pct}%`, 1.6, 'right'], [`${mt.fat_g * 9} kcal`, 1.2, 'right']]} />
          </View>
        </Section>

        {/* ---- 4 ---- */}
        <Section n="4" title="Personalised meal schedule & nutrition (estimates)" keep>
          <View style={s.table}>
            <Row head cells={[['Meal', 2.2], ['Time', 1.6], ['kcal', 1, 'right'], ['Protein', 1.2, 'right'], ['Carbs', 1.2, 'right'], ['Fat', 1.2, 'right']]} />
            {meals.map((m) => (
              <Row key={m.slot} cells={[[t(SLOT_LABELS[m.slot]), 2.2], [t(m.suggested_time), 1.6], [m.calories, 1, 'right'], [`${m.protein_g} g`, 1.2, 'right'], [`${m.carbs_g} g`, 1.2, 'right'], [`${m.fat_g} g`, 1.2, 'right']]} />
            ))}
            <Row total last cells={[['Daily total', 3.8], [plan.totals.calories, 1, 'right'], [`${plan.totals.protein_g} g`, 1.2, 'right'], [`${plan.totals.carbs_g} g`, 1.2, 'right'], [`${plan.totals.fat_g} g`, 1.2, 'right']]} />
          </View>
        </Section>

        {/* ---- 5 ---- */}
        <Section n="5" title="Your meals, portions & calories" ahead={150}>
          <View style={s.mealGrid}>
            {meals.map((m) => (
              <View style={[s.meal, { borderTopWidth: 3, borderTopColor: SLOT_COLORS[m.slot] }]} key={m.slot} wrap={false}>
                <View style={s.mealHead}>
                  <View><Text style={s.mealTitle}>{t(SLOT_LABELS[m.slot])}</Text><Text style={s.mealTime}>{t(m.suggested_time)}</Text></View>
                  <Text style={s.mealKcal}>{m.calories} <Text style={s.mealTime}>kcal</Text></Text>
                </View>
                {m.items.map((i, idx) => (
                  <View style={s.item} key={idx}><Text style={s.itemFood}>{t(i.food)}</Text><Text style={s.itemQty}>{t(i.quantity)}</Text></View>
                ))}
                <View style={s.mealMacros}><Text>Protein {m.protein_g} g</Text><Text>Carbs {m.carbs_g} g</Text><Text>Fat {m.fat_g} g</Text></View>
                {m.notes ? <Text style={s.mealNote}>{t(m.notes)}</Text> : null}
              </View>
            ))}
          </View>
        </Section>

        {/* ---- 6 ---- */}
        <Section n="6" title="Hydration guidance" keep>
          <View style={s.callout}>
            <Text><Text style={s.bold}>{t(`About ${plan.hydration.daily_litres} litres of fluids per day`)}</Text> (estimate). {t(plan.hydration.guidance)}</Text>
          </View>
        </Section>

        {/* ---- 7 ---- */}
        <Section n="7" title="Foods to prefer, and foods to avoid or limit" keep>
          <View style={s.twoCol}>
            <View style={[s.col, s.colGood]}>
              <Text style={s.colTitle}>Prefer</Text>
              <Bullets items={plan.foods_to_prefer.map(t)} bulletColor={C.green} />
            </View>
            <View style={[s.col, s.colLimit]}>
              <Text style={s.colTitle}>Avoid or limit</Text>
              <Bullets items={[...avoid.map((a) => `You asked to avoid: ${t(a)}`), ...plan.foods_to_limit.map(t)]} bulletColor="#d9534f" />
            </View>
          </View>
        </Section>

        {/* ---- 8 ---- */}
        <Section n="8" title="Practical lifestyle recommendations">
          <Bullets items={[...plan.nutrition_tips, ...plan.lifestyle_tips].map(t)} bulletColor={C.green} />
        </Section>

        {/* ---- 9 ---- */}
        <Section n="9" title="Important nutrition & medical disclaimers" keep>
          <View style={s.disclaimer}><Bullets items={g.disclaimers.map(t)} bulletColor="#8a6d1f" /></View>
        </Section>

        <Text style={s.closing}>{BRAND.name} | {BRAND.tagline}</Text>
      </Page>
    </Document>
  )
}

// Returns { blob, fileName }.
export async function buildReportPdf(report) {
  const d = report.diet_details_snapshot
  const day = new Date(report.created_at).toISOString().slice(0, 10)
  const fileName = `FITGEN Diet Report - ${t(d.full_name || 'User').trim() || 'User'} - ${day}.pdf`
  const logoUrl = `${window.location.origin}/fitgen-logo.png`
  const blob = await pdf(<ReportDocument report={report} logoUrl={logoUrl} />).toBlob()
  return { blob, fileName }
}
