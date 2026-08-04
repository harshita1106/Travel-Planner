export interface ItineraryInput {
  fromLocation: string;
  destination: string;
  travelDate: string;
  duration: number;
  budget: 'Budget' | 'Moderate' | 'Luxury';
  interests: string[];
  vibes: string[];
  transportation: 'Flight' | 'Train' | 'Bus' | 'Car';
  travelers: number;
}

export interface Activity {
  time: string;
  title: string;
  description: string;
  duration: string;
  cost: string;
  transit: string;
  mapsUrl: string;
  image: string;
}

export interface Meal {
  name: string;
  description: string;
  mapsUrl: string;
}

export interface DayPlan {
  dayNumber: number;
  theme: string;
  activities: Activity[];
  meals: {
    lunch: Meal;
    dinner: Meal;
  };
}

export interface Hotel {
  name: string;
  description: string;
  costPerNight: string;
  mapsUrl: string;
  image: string;
}

export interface WeatherInfo {
  tempRange: string;
  condition: string;
  seasonalTip: string;
}

export interface TransportDetails {
  type: 'Flight' | 'Train' | 'Bus' | 'Car';
  nameNumber: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  route: string;
  boardingPoint: string;
  dropoffPoint: string;
  seatClass: string;
  fare: string;
  status: 'On Time' | 'Delayed';
}

export interface ItineraryData {
  tripSummary: string;
  estimatedTotalCost: string;
  weather: WeatherInfo;
  hotels: Hotel[];
  days: DayPlan[];
  packingList: string[];
  travelTips: string[];
  transportDetails: TransportDetails;
}

export interface SavedItinerary {
  id: string;
  fromLocation: string;
  destination: string;
  travelDate: string;
  duration: number;
  budget: string;
  interests: string[];
  vibes: string[];
  transportation: string;
  travelers: number;
  status: 'Upcoming' | 'Completed' | 'Cancelled';
  itineraryData: ItineraryData;
  createdAt: string;
}
