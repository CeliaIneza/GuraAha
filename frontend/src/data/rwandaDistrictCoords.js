// Approximate center coordinates [lat, lng] for Rwanda's 30 Districts & 5 Provinces
export const RWANDA_DEFAULT_COORDS = [-1.9441, 30.0619]; // Kigali center

export const RWANDA_LOCATION_COORDS = {
  // Kigali City
  'kigali city': [-1.9441, 30.0619],
  'umujyi wa kigali': [-1.9441, 30.0619],
  'gasabo': [-1.8942, 30.1258],
  'kicukiro': [-1.9942, 30.1033],
  'nyarugenge': [-1.9536, 30.0448],

  // Northern Province
  'northern': [-1.5944, 29.8833],
  'amajyaruguru': [-1.5944, 29.8833],
  'burera': [-1.4828, 29.8394],
  'gakenke': [-1.6967, 29.7867],
  'gicumbi': [-1.5764, 30.0675],
  'musanze': [-1.4998, 29.6349],
  'rulindo': [-1.7208, 29.9978],

  // Southern Province
  'southern': [-2.375, 29.75],
  'amajyepfo': [-2.375, 29.75],
  'gisagara': [-2.5964, 29.8453],
  'huye': [-2.5967, 29.7394],
  'kamonyi': [-2.0114, 29.9036],
  'muhanga': [-2.0833, 29.75],
  'nyamagabe': [-2.4736, 29.5567],
  'nyanza': [-2.3517, 29.7508],
  'nyaruguru': [-2.6833, 29.5167],
  'ruhango': [-2.2267, 29.7767],

  // Eastern Province
  'eastern': [-1.95, 30.43],
  'iburasirazuba': [-1.95, 30.43],
  'bugesera': [-2.2036, 30.1453],
  'gatsibo': [-1.5942, 30.4342],
  'kayonza': [-1.8833, 30.525],
  'kirehe': [-2.2564, 30.6542],
  'ngoma': [-2.1617, 30.5333],
  'nyagatare': [-1.2981, 30.3247],
  'rwamagana': [-1.9486, 30.4347],

  // Western Province
  'western': [-2.05, 29.35],
  'iburengerazuba': [-2.05, 29.35],
  'karongi': [-2.0631, 29.3497],
  'ngororero': [-1.8686, 29.6275],
  'nyabihu': [-1.6489, 29.5067],
  'nyamasheke': [-2.3236, 29.1233],
  'rubavu': [-1.6828, 29.2603],
  'rusizi': [-2.4847, 28.9075],
  'rutsiro': [-1.9333, 29.325],
};

export function getCoordsForLocationNames(districtName, provinceName) {
  const distKey = String(districtName || '').trim().toLowerCase();
  if (distKey && RWANDA_LOCATION_COORDS[distKey]) {
    return { coords: RWANDA_LOCATION_COORDS[distKey], zoom: 13 };
  }
  const provKey = String(provinceName || '').trim().toLowerCase();
  if (provKey && RWANDA_LOCATION_COORDS[provKey]) {
    return { coords: RWANDA_LOCATION_COORDS[provKey], zoom: 10 };
  }
  return { coords: RWANDA_DEFAULT_COORDS, zoom: 12 };
}
