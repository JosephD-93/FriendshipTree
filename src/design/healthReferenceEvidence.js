// Evidence records describe the particular version used, not universal medical standards.
const checked="2026-12-14";
const niceUrl="https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity";
export const HEALTH_EVIDENCE=Object.freeze({
 bmi:{kind:"Clinical guideline",organisation:"NICE",reference:"NG246 · 1.9.10–1.9.13",year:"2022",published:"2025-01-14",updated:"2026-01-08",checked,url:niceUrl,scope:"General adult BMI categories; lower thresholds apply to specified ethnic groups; caution with high muscle mass and older adults."},
 waist:{kind:"Clinical guideline",organisation:"NICE",reference:"NG246 · 1.9.8, 1.9.14–1.9.15",year:"2022",published:"2025-01-14",updated:"2026-01-08",checked,url:niceUrl,scope:"Adults with BMI below 35. Update date refers to the guideline, not necessarily this recommendation."},
 hunt:{kind:"Research model",organisation:"NTNU / HUNT Study",reference:"Nes et al. (2011); HUNT 3 reference data (2014)",year:"2011",published:"2011",updated:null,checked,url:"https://pubmed.ncbi.nlm.nih.gov/21502897/",secondary:"https://doi.org/10.1371/journal.pone.0113884",secondaryLabel:"2014 reference data",scope:"App uses the original non-exercise equation and interpolates 2014 age-group reference means. Not a clinical diagnostic standard."},
 anthro:{kind:"Research model",organisation:"Instituto Nacional de Geriatría / UNAM research team",reference:"Fermín-Martínez et al. · S-AnthropoAge",year:"2022",published:"2022-12-22",updated:null,checked,url:"https://pubmed.ncbi.nlm.nih.gov/36547004/",secondary:"https://pubmed.ncbi.nlm.nih.gov/40544162/",secondaryLabel:"2025 multinational validation",scope:"Online 2022; journal issue 2023. Uses the pinned original simplified equation; validation is not a model revision."},
 pheno:{kind:"Research model",organisation:"UCLA / NIH / Levine et al. research consortium",reference:"Clinical Phenotypic Age (NHANES)",year:"2018",published:"2018-04-18",updated:null,checked,url:"https://pubmed.ncbi.nlm.nih.gov/29676998/",secondary:"https://pubmed.ncbi.nlm.nih.gov/30596641/",secondaryLabel:"2018 independent validation",scope:"Original clinical blood-based equation, not DNA methylation PhenoAge or a clinical diagnostic standard."},
 fitdays:{kind:"Device estimate",organisation:"Fitdays",reference:"Manufacturer-reported body age",year:null,published:null,updated:null,checked:null,scope:"Manufacturer method and revision not independently verified. Not a clinical reference."},
 laboratory:{kind:"Reference interval methodology",organisation:"CLSI / IFCC",reference:"EP28-A3c, 3rd edition",year:"2010",published:"2010-10-19",updated:null,reaffirmed:"2020-04",checked,url:"https://clsi.org/shop/standards/ep28/",secondary:"https://clsi.org/shop/standards/ep28ig/",secondaryLabel:"2022 verification guide",scope:"Guidance for establishing and verifying laboratory intervals; does not establish any specific patient's or laboratory's numerical range."}
});
const trim=v=>typeof v==="string"?v.trim():"";
export function referenceEvidenceLabel(e={}){
 const organisation=trim(e.organisation)||"Organisation not recorded";
 const items=[organisation,trim(e.reference),e.year?(e.kind==="Research model"?"Study year ":e.kind==="Clinical guideline"?"Recommendation year ":"Reference year ")+e.year:"Original year not recorded",e.published?"Published "+e.published:"",e.updated?(e.kind==="Clinical guideline"?"Guideline updated ":"Updated ")+e.updated:e.kind==="Research model"?"Model revision date not recorded":"Revision date not recorded",e.reaffirmed?"Reaffirmed "+e.reaffirmed:""].filter(Boolean);
 return items.join(" · ");
}
export function recordedEvidence(e={},kind="Laboratory interval"){
 return {kind,organisation:trim(e.organisation),reference:trim(e.reference),year:trim(e.year),updated:trim(e.updated)};
}
export function labEvidence(draw={},key){
 // Filename and sample date are deliberately not treated as laboratory or guideline provenance.
 const base=draw.referenceEvidence||{};
 const override=key?draw.ranges?.[key]?.evidence:null;
 return recordedEvidence(override||base);
}
