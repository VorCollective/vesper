import { getAllAirports, type Airport } from '@/lib/airports';

export type AfricaSubregion = 'Northern Africa' | 'Western Africa' | 'Middle Africa' | 'Eastern Africa' | 'Southern Africa';
export type CoverageTier = 'core' | 'expanded' | 'catalogue-only';
export type HubType = 'airport' | 'port' | 'logistics';

export interface BoundingBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface AfricaCountry {
  code: string;
  iso3: string;
  name: string;
  subregion: AfricaSubregion;
  capital: string;
  bbox: BoundingBox;
  coverageTier: CoverageTier;
  aviationAirportCodes: string[];
  hubs: AfricaHub[];
}

export interface AfricaHub {
  id: string;
  name: string;
  city: string;
  type: HubType;
  roles: string[];
  iata?: string;
  icao?: string;
}

export interface ProviderHealth {
  id: string;
  label: string;
  kind: 'live' | 'enrichment' | 'metadata';
  status: 'ready' | 'not_configured' | 'catalogue_only';
  configured: boolean;
  liveObservations: false;
  requiresCredentials: boolean;
  credentialEnvironment: string[];
  note: string;
}

export interface AfricaOperationsOverview {
  generatedAt: string;
  dataPolicy: string;
  coverage: {
    countries: number;
    subregions: number;
    tiers: Record<CoverageTier, number>;
    liveObservationsIncluded: false;
    aviationCatalogueCountries: number;
    hubs: number;
  };
  countries: AfricaCountry[];
  subregions: Array<{ id: AfricaSubregion; countries: number; bbox: BoundingBox }>;
  sources: ProviderHealth[];
}

const country = (
  code: string, iso3: string, name: string, subregion: AfricaSubregion, capital: string,
  bbox: BoundingBox, coverageTier: CoverageTier, aviationAirportCodes: string[] = [], hubs: AfricaHub[] = [],
): AfricaCountry => ({ code, iso3, name, subregion, capital, bbox, coverageTier, aviationAirportCodes, hubs });

const airport = (id: string, name: string, city: string, iata: string, icao: string, roles: string[]): AfricaHub => ({ id, name, city, type: 'airport', iata, icao, roles });
const port = (id: string, name: string, city: string, roles: string[]): AfricaHub => ({ id, name, city, type: 'port', roles });
const logistics = (id: string, name: string, city: string, roles: string[]): AfricaHub => ({ id, name, city, type: 'logistics', roles });

/** ISO 3166-1 sovereign-state coverage for the African continent (54 countries). */
export const AFRICA_COUNTRIES: AfricaCountry[] = [
  country('DZ','DZA','Algeria','Northern Africa','Algiers',{west:-8.67,south:18.97,east:11.99,north:37.09},'expanded',['ALG','ORN','CZL'],[airport('ALG','Houari Boumediene','Algiers','ALG','DAAG',['international','cargo']),port('DZ-ALG','Port of Algiers','Algiers',['container','general-cargo'])]),
  country('EG','EGY','Egypt','Northern Africa','Cairo',{west:24.7,south:21.7,east:36.9,north:31.7},'core',['CAI','HRG','SSH','HBE','LXR','ASW'],[airport('CAI','Cairo International','Cairo','CAI','HECA',['international','cargo']),port('EG-PSD','Port Said','Port Said',['container','Suez-corridor']),logistics('EG-SUEZ','Suez logistics corridor','Suez',['transshipment','land-bridge'])]),
  country('LY','LBY','Libya','Northern Africa','Tripoli',{west:9.3,south:19.5,east:25.2,north:33.2},'expanded',['MJI','BEN'],[airport('MJI','Mitiga International','Tripoli','MJI','HLLM',['international']),port('LY-TRI','Port of Tripoli','Tripoli',['general-cargo'])]),
  country('MA','MAR','Morocco','Northern Africa','Rabat',{west:-13.2,south:27.6,east:-1.0,north:35.9},'core',['CMN','RAK','FEZ','AGA','NDR'],[airport('CMN','Mohammed V International','Casablanca','CMN','GMMN',['international','cargo']),port('MA-TNG','Tanger Med','Tangier',['container','transshipment']),logistics('MA-CAS','Casablanca logistics cluster','Casablanca',['air-cargo','distribution'])]),
  country('SD','SDN','Sudan','Northern Africa','Khartoum',{west:21.8,south:8.7,east:38.6,north:22.2},'catalogue-only',['KRT','PZU'],[port('SD-PSD','Port Sudan','Port Sudan',['container','general-cargo'])]),
  country('TN','TUN','Tunisia','Northern Africa','Tunis',{west:7.5,south:30.2,east:11.6,north:37.5},'expanded',['TUN','SFA','DJE'],[airport('TUN','Tunis-Carthage International','Tunis','TUN','DTTA',['international','cargo']),port('TN-RAD','Port of Radès','Tunis',['container','general-cargo'])]),
  country('BJ','BEN','Benin','Western Africa','Porto-Novo',{west:0.8,south:6.2,east:3.9,north:12.4},'catalogue-only',['COO'],[port('BJ-COT','Port of Cotonou','Cotonou',['container','regional-gateway'])]),
  country('BF','BFA','Burkina Faso','Western Africa','Ouagadougou',{west:-5.5,south:9.4,east:2.4,north:15.1},'catalogue-only',['OUA'],[logistics('BF-OUA','Ouagadougou dry-port network','Ouagadougou',['inland-logistics'])]),
  country('CV','CPV','Cabo Verde','Western Africa','Praia',{west:-25.4,south:14.8,east:-22.6,north:17.2},'catalogue-only',['SID','RAI'],[port('CV-MIN','Port of Mindelo','Mindelo',['maritime-services','transshipment'])]),
  country('CI','CIV','Côte d’Ivoire','Western Africa','Yamoussoukro',{west:-8.6,south:4.3,east:-2.5,north:10.7},'expanded',['ABJ'],[airport('ABJ','Félix-Houphouët-Boigny International','Abidjan','ABJ','DIAP',['international','cargo']),port('CI-ABJ','Port of Abidjan','Abidjan',['container','regional-gateway'])]),
  country('GM','GMB','Gambia','Western Africa','Banjul',{west:-16.8,south:13.0,east:-13.8,north:13.8},'catalogue-only',[],[port('GM-BJL','Port of Banjul','Banjul',['general-cargo'])]),
  country('GH','GHA','Ghana','Western Africa','Accra',{west:-3.3,south:4.7,east:1.3,north:11.2},'core',['ACC','KMS'],[airport('ACC','Kotoka International','Accra','ACC','DGAA',['international','cargo']),port('GH-TEM','Port of Tema','Tema',['container','regional-gateway']),logistics('GH-TEM','Tema logistics zone','Tema',['distribution','inland-logistics'])]),
  country('GN','GIN','Guinea','Western Africa','Conakry',{west:-15.1,south:7.2,east:-7.6,north:12.7},'catalogue-only',['CKY'],[port('GN-CON','Port of Conakry','Conakry',['container','general-cargo'])]),
  country('GW','GNB','Guinea-Bissau','Western Africa','Bissau',{west:-16.7,south:10.9,east:-13.6,north:12.7},'catalogue-only',[],[port('GW-BIS','Port of Bissau','Bissau',['general-cargo'])]),
  country('LR','LBR','Liberia','Western Africa','Monrovia',{west:-11.5,south:4.3,east:-7.4,north:8.6},'catalogue-only',['ROB'],[port('LR-MON','Freeport of Monrovia','Monrovia',['general-cargo','bulk'])]),
  country('ML','MLI','Mali','Western Africa','Bamako',{west:-12.2,south:10.1,east:4.3,north:25.0},'catalogue-only',['BKO'],[logistics('ML-BKO','Bamako inland logistics node','Bamako',['inland-logistics'])]),
  country('MR','MRT','Mauritania','Western Africa','Nouakchott',{west:-17.1,south:14.7,east:-4.8,north:27.3},'catalogue-only',[],[port('MR-NOU','Port of Nouakchott','Nouakchott',['general-cargo','bulk'])]),
  country('NE','NER','Niger','Western Africa','Niamey',{west:0.2,south:11.7,east:16.0,north:23.5},'catalogue-only',['NIM'],[logistics('NE-NIM','Niamey inland logistics node','Niamey',['inland-logistics'])]),
  country('NG','NGA','Nigeria','Western Africa','Abuja',{west:2.7,south:4.3,east:14.6,north:13.9},'core',['LOS','ABV','KAN','PHC','ENU'],[airport('LOS','Murtala Muhammed International','Lagos','LOS','DNMM',['international','cargo']),port('NG-LAG','Lagos Port Complex','Lagos',['container','regional-gateway']),logistics('NG-LAG','Lagos logistics cluster','Lagos',['distribution','air-cargo'])]),
  country('SN','SEN','Senegal','Western Africa','Dakar',{west:-17.6,south:12.3,east:-11.3,north:16.7},'expanded',['DSS','DKR'],[airport('DSS','Blaise Diagne International','Dakar','DSS','GOBD',['international','cargo']),port('SN-DKR','Port of Dakar','Dakar',['container','regional-gateway'])]),
  country('SL','SLE','Sierra Leone','Western Africa','Freetown',{west:-13.3,south:6.9,east:-10.3,north:10.0},'catalogue-only',['FNA'],[port('SL-FNA','Queen Elizabeth II Quay','Freetown',['general-cargo'])]),
  country('TG','TGO','Togo','Western Africa','Lomé',{west:-0.2,south:6.0,east:1.8,north:11.1},'catalogue-only',['LFW'],[port('TG-LOM','Port of Lomé','Lomé',['container','regional-gateway'])]),
  country('AO','AGO','Angola','Middle Africa','Luanda',{west:11.6,south:-18.0,east:24.1,north:-4.4},'expanded',['LAD'],[airport('LAD','Quatro de Fevereiro International','Luanda','LAD','FNLU',['international','cargo']),port('AO-LUA','Port of Luanda','Luanda',['container','oil-services'])]),
  country('CM','CMR','Cameroon','Middle Africa','Yaoundé',{west:8.5,south:1.7,east:16.2,north:13.1},'expanded',['DLA','NSI'],[airport('DLA','Douala International','Douala','DLA','FKKD',['international','cargo']),port('CM-DLA','Port of Douala','Douala',['container','regional-gateway'])]),
  country('CF','CAF','Central African Republic','Middle Africa','Bangui',{west:14.4,south:2.2,east:27.5,north:11.0},'catalogue-only',['BGF'],[]),
  country('TD','TCD','Chad','Middle Africa','N’Djamena',{west:14.2,south:7.4,east:24.0,north:23.5},'catalogue-only',['NDJ'],[logistics('TD-NDJ','N’Djamena inland logistics node','N’Djamena',['inland-logistics'])]),
  country('CG','COG','Republic of the Congo','Middle Africa','Brazzaville',{west:11.1,south:-5.0,east:18.7,north:3.7},'catalogue-only',['BZV','PNR'],[port('CG-PNR','Port of Pointe-Noire','Pointe-Noire',['container','deepwater'])]),
  country('CD','COD','Democratic Republic of the Congo','Middle Africa','Kinshasa',{west:12.2,south:-13.5,east:31.3,north:5.4},'expanded',['FIH','FBM','GOM'],[airport('FIH','N’djili International','Kinshasa','FIH','FZAA',['international','cargo']),logistics('CD-LUB','Lubumbashi logistics node','Lubumbashi',['inland-logistics','mining-supply'])]),
  country('GQ','GNQ','Equatorial Guinea','Middle Africa','Malabo',{west:5.6,south:-1.5,east:11.4,north:3.8},'catalogue-only',['SSG'],[port('GQ-MAL','Port of Malabo','Malabo',['oil-services','general-cargo'])]),
  country('GA','GAB','Gabon','Middle Africa','Libreville',{west:8.7,south:-4.0,east:14.5,north:2.3},'catalogue-only',['LBV'],[port('GA-OWE','Port of Owendo','Libreville',['container','bulk'])]),
  country('ST','STP','São Tomé and Príncipe','Middle Africa','São Tomé',{west:6.4,south:0.0,east:7.5,north:1.7},'catalogue-only',['TMS'],[port('ST-SAO','Port of São Tomé','São Tomé',['general-cargo'])]),
  country('BI','BDI','Burundi','Eastern Africa','Gitega',{west:29.0,south:-4.5,east:30.9,north:-2.3},'catalogue-only',['BJM'],[]),
  country('KM','COM','Comoros','Eastern Africa','Moroni',{west:43.2,south:-12.4,east:44.6,north:-11.3},'catalogue-only',['HAH'],[port('KM-MOR','Port of Moroni','Moroni',['general-cargo'])]),
  country('DJ','DJI','Djibouti','Eastern Africa','Djibouti',{west:41.8,south:10.9,east:43.4,north:12.7},'expanded',[],[port('DJ-DJI','Port of Djibouti','Djibouti',['container','regional-gateway','naval-logistics']),logistics('DJ-DJI','Djibouti logistics corridor','Djibouti',['transshipment','land-bridge'])]),
  country('ER','ERI','Eritrea','Eastern Africa','Asmara',{west:36.4,south:12.4,east:43.2,north:18.0},'catalogue-only',['ASM'],[port('ER-MAS','Port of Massawa','Massawa',['general-cargo'])]),
  country('ET','ETH','Ethiopia','Eastern Africa','Addis Ababa',{west:33.0,south:3.4,east:48.0,north:14.9},'core',['ADD'],[airport('ADD','Bole International','Addis Ababa','ADD','HAAB',['international','cargo']),logistics('ET-ADD','Addis Ababa air-cargo hub','Addis Ababa',['air-cargo','regional-connection'])]),
  country('KE','KEN','Kenya','Eastern Africa','Nairobi',{west:33.9,south:-4.7,east:41.9,north:5.0},'core',['NBO','MBA'],[airport('NBO','Jomo Kenyatta International','Nairobi','NBO','HKJK',['international','cargo']),port('KE-MBA','Port of Mombasa','Mombasa',['container','regional-gateway']),logistics('KE-NBO','Nairobi logistics cluster','Nairobi',['air-cargo','distribution'])]),
  country('MG','MDG','Madagascar','Eastern Africa','Antananarivo',{west:43.2,south:-25.6,east:50.5,north:-11.9},'expanded',['TNR'],[port('MG-TMM','Port of Toamasina','Toamasina',['container','regional-gateway'])]),
  country('MW','MWI','Malawi','Eastern Africa','Lilongwe',{west:32.7,south:-17.1,east:35.9,north:-9.4},'catalogue-only',[],[logistics('MW-LIL','Lilongwe inland logistics node','Lilongwe',['inland-logistics'])]),
  country('MU','MUS','Mauritius','Eastern Africa','Port Louis',{west:56.5,south:-20.6,east:57.8,north:-19.9},'expanded',['MRU'],[airport('MRU','Sir Seewoosagur Ramgoolam International','Plaine Magnien','MRU','FIMP',['international','cargo']),port('MU-PLU','Port Louis Harbour','Port Louis',['container','transshipment'])]),
  country('RW','RWA','Rwanda','Eastern Africa','Kigali',{west:28.8,south:-2.9,east:30.9,north:-1.0},'expanded',['KGL'],[airport('KGL','Kigali International','Kigali','KGL','HRYR',['international','cargo']),logistics('RW-KGL','Kigali logistics node','Kigali',['air-cargo','inland-logistics'])]),
  country('SC','SYC','Seychelles','Eastern Africa','Victoria',{west:46.2,south:-10.5,east:56.3,north:-3.7},'catalogue-only',['SEZ'],[port('SC-VIC','Port Victoria','Victoria',['container','maritime-services'])]),
  country('SO','SOM','Somalia','Eastern Africa','Mogadishu',{west:40.9,south:-1.7,east:51.4,north:12.0},'catalogue-only',['MGQ','HGA'],[port('SO-MOG','Port of Mogadishu','Mogadishu',['general-cargo'])]),
  country('SS','SSD','South Sudan','Eastern Africa','Juba',{west:23.4,south:3.5,east:35.9,north:12.2},'catalogue-only',['JUB'],[logistics('SS-JUB','Juba inland logistics node','Juba',['inland-logistics'])]),
  country('TZ','TZA','Tanzania','Eastern Africa','Dodoma',{west:29.3,south:-11.8,east:40.5,north:-1.0},'expanded',['DAR','ZNZ','JRO'],[airport('DAR','Julius Nyerere International','Dar es Salaam','DAR','HTDA',['international','cargo']),port('TZ-DAR','Port of Dar es Salaam','Dar es Salaam',['container','regional-gateway'])]),
  country('UG','UGA','Uganda','Eastern Africa','Kampala',{west:29.6,south:-1.5,east:35.0,north:4.2},'expanded',['EBB'],[airport('EBB','Entebbe International','Entebbe','EBB','HUEN',['international','cargo']),logistics('UG-KLA','Kampala inland logistics node','Kampala',['inland-logistics'])]),
  country('ZM','ZMB','Zambia','Eastern Africa','Lusaka',{west:21.9,south:-18.1,east:33.7,north:-8.2},'catalogue-only',['LUN','LVI','NLA'],[logistics('ZM-LUN','Lusaka logistics node','Lusaka',['inland-logistics','regional-distribution'])]),
  country('ZW','ZWE','Zimbabwe','Eastern Africa','Harare',{west:25.2,south:-22.4,east:33.1,north:-15.6},'catalogue-only',['HRE','BUQ','VFA'],[logistics('ZW-HRE','Harare logistics node','Harare',['inland-logistics'])]),
  country('BW','BWA','Botswana','Southern Africa','Gaborone',{west:19.9,south:-26.9,east:29.4,north:-17.8},'catalogue-only',['GBE'],[logistics('BW-GAB','Gaborone logistics node','Gaborone',['inland-logistics'])]),
  country('LS','LSO','Lesotho','Southern Africa','Maseru',{west:27.0,south:-30.7,east:29.5,north:-28.6},'catalogue-only',[],[]),
  country('NA','NAM','Namibia','Southern Africa','Windhoek',{west:11.7,south:-29.0,east:25.3,north:-16.9},'expanded',['WDH','WVB'],[airport('WDH','Hosea Kutako International','Windhoek','WDH','FYWH',['international','cargo']),port('NA-WVB','Port of Walvis Bay','Walvis Bay',['container','regional-gateway'])]),
  country('ZA','ZAF','South Africa','Southern Africa','Pretoria',{west:16.4,south:-34.8,east:32.9,north:-22.1},'core',['JNB','CPT','DUR'],[airport('JNB','O R Tambo International','Johannesburg','JNB','FAOR',['international','cargo']),airport('CPT','Cape Town International','Cape Town','CPT','FACT',['international','cargo']),port('ZA-DUR','Port of Durban','Durban',['container','regional-gateway']),logistics('ZA-JNB','Gauteng logistics cluster','Johannesburg',['air-cargo','distribution'])]),
  country('SZ','SWZ','Eswatini','Southern Africa','Mbabane',{west:30.8,south:-27.3,east:32.1,north:-25.7},'catalogue-only',[],[]),
  country('MZ','MOZ','Mozambique','Southern Africa','Maputo',{west:30.2,south:-26.9,east:40.8,north:-10.5},'expanded',['MPM','VNX'],[airport('MPM','Maputo International','Maputo','MPM','FQMA',['international','cargo']),port('MZ-MAP','Port of Maputo','Maputo',['container','bulk','regional-gateway'])]),
];

export const AFRICA_SUBREGIONS: AfricaSubregion[] = ['Northern Africa','Western Africa','Middle Africa','Eastern Africa','Southern Africa'];

const airportByCode = new Map(getAllAirports().flatMap((item) => [[item.iata, item], [item.icao, item]]));
export function enrichCountry(country: AfricaCountry): AfricaCountry {
  const aviationAirportCodes = country.aviationAirportCodes.filter((code) => airportByCode.has(code));
  return { ...country, aviationAirportCodes };
}

export function providerHealth(): ProviderHealth[] {
  const opensky = Boolean(process.env.OPENSKY_CLIENT_ID && process.env.OPENSKY_CLIENT_SECRET);
  const ais = Boolean(process.env.AIS_API_KEY || process.env.MARINE_TRAFFIC_API_KEY);
  const acled = Boolean(process.env.ACLED_ACCESS_TOKEN || process.env.ACLED_EMAIL);
  return [
    { id:'catalogue', label:'VESPER static Africa catalogue', kind:'metadata', status:'ready', configured:true, liveObservations:false, requiresCredentials:false, credentialEnvironment:[], note:'Static country, boundary, hub and coverage metadata.' },
    { id:'opensky', label:'OpenSky Network', kind:'live', status:opensky ? 'ready' : 'not_configured', configured:opensky, liveObservations:false, requiresCredentials:true, credentialEnvironment:['OPENSKY_CLIENT_ID','OPENSKY_CLIENT_SECRET'], note:'Credentials are required for authenticated aircraft state vectors; this endpoint does not fetch them.' },
    { id:'ais', label:'AIS provider', kind:'live', status:ais ? 'ready' : 'not_configured', configured:ais, liveObservations:false, requiresCredentials:true, credentialEnvironment:['AIS_API_KEY or MARINE_TRAFFIC_API_KEY'], note:'A provider-specific API key and vessel coverage policy are required for live maritime positions.' },
    { id:'acled', label:'ACLED', kind:'live', status:acled ? 'ready' : 'not_configured', configured:acled, liveObservations:false, requiresCredentials:true, credentialEnvironment:['ACLED_ACCESS_TOKEN','ACLED_EMAIL'], note:'An ACLED account/token is required for conflict-event data; no events are included here.' },
    { id:'gdelt', label:'GDELT', kind:'enrichment', status:'catalogue_only', configured:true, liveObservations:false, requiresCredentials:false, credentialEnvironment:[], note:'Can be queried separately for media/event enrichment; no live results are included here.' },
  ];
}

function unionBox(countries: AfricaCountry[]): BoundingBox {
  return countries.reduce((box, item) => ({ west:Math.min(box.west,item.bbox.west), south:Math.min(box.south,item.bbox.south), east:Math.max(box.east,item.bbox.east), north:Math.max(box.north,item.bbox.north) }), { west:Infinity, south:Infinity, east:-Infinity, north:-Infinity });
}

export function getAfricaOverview(): AfricaOperationsOverview {
  const countries = AFRICA_COUNTRIES.map(enrichCountry);
  const subregions = AFRICA_SUBREGIONS.map((id) => { const members = countries.filter((c) => c.subregion === id); return { id, countries: members.length, bbox: unionBox(members) }; });
  const tiers = countries.reduce((acc, item) => { acc[item.coverageTier] += 1; return acc; }, { core:0, expanded:0, 'catalogue-only':0 } as Record<CoverageTier, number>);
  return {
    generatedAt: new Date().toISOString(),
    dataPolicy: 'Static metadata only. No live aircraft, vessel, conflict, weather or other observations are synthesized by this endpoint.',
    coverage: { countries:countries.length, subregions:subregions.length, tiers, liveObservationsIncluded:false, aviationCatalogueCountries:countries.filter((c) => c.aviationAirportCodes.length > 0).length, hubs:countries.reduce((n,c) => n+c.hubs.length,0) },
    countries,
    subregions,
    sources: providerHealth(),
  };
}

export function filterAfricaCountries(params: { country?: string | null; subregion?: string | null }): AfricaCountry[] {
  const countryQuery = params.country?.trim().toLowerCase();
  const subregionQuery = params.subregion?.trim().toLowerCase();
  return getAfricaOverview().countries.filter((item) => {
    const exactCode = countryQuery && (item.code.toLowerCase() === countryQuery || item.iso3.toLowerCase() === countryQuery);
    const anyExactCode = countryQuery && getAfricaOverview().countries.some((candidate) => candidate.code.toLowerCase() === countryQuery || candidate.iso3.toLowerCase() === countryQuery);
    const countryMatch = !countryQuery || (anyExactCode ? Boolean(exactCode) : item.name.toLowerCase().includes(countryQuery));
    const subregionMatch = !subregionQuery || item.subregion.toLowerCase() === subregionQuery || item.subregion.toLowerCase().includes(subregionQuery);
    return countryMatch && subregionMatch;
  });
}

export function airportForCode(code: string): Airport | null { return airportByCode.get(code.toUpperCase()) ?? null; }
