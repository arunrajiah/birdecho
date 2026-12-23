export interface Station {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface Detection {
  id: string;
  speciesId: string;
  commonName: string;
  scientificName: string;
  timestamp: string;
  confidence: number;
  soundscapeUrl?: string;
  imageUrl?: string;
  /** Read from Wildlife Network because the station was out of reach: no recording or detail page. */
  remote?: boolean;
}

export interface RecordsPage {
  records: Detection[];
  cursor?: string;
}

export interface Stats {
  totalRecords: number;
  uniqueSpecies: number;
  recordsToday: number;
  /** Set when the station was out of reach and these come from Wildlife Network: they cover only this many days. */
  fromNetworkDays?: number;
}

export interface Species {
  id: string;
  commonName: string;
  scientificName: string;
  imageUrl?: string;
  count: number;
}
