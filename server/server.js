import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { saveItinerary, getItineraries, getItineraryById, deleteItinerary, updateItineraryStatus } from './database.js';
import { getCountryData } from './mockData.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'healthy', message: 'AeroPlan AI Travel Planner API is running successfully.' });
});

// Session storage or local override for Gemini API Key
let geminiApiKey = process.env.GEMINI_API_KEY || '';

// Endpoints
app.post('/api/settings/api-key', (req, res) => {
  const { apiKey } = req.body;
  geminiApiKey = apiKey || '';
  res.json({ success: true, message: apiKey ? 'API Key saved for session.' : 'API Key cleared.' });
});

app.get('/api/settings/api-key', (req, res) => {
  res.json({ hasKey: !!geminiApiKey });
});

app.get('/api/itineraries', async (req, res) => {
  try {
    const list = await getItineraries();
    res.json(list);
  } catch (error) {
    console.error('Error fetching itineraries:', error);
    res.status(500).json({ error: 'Failed to retrieve itineraries' });
  }
});

app.get('/api/itineraries/:id', async (req, res) => {
  try {
    const itinerary = await getItineraryById(req.params.id);
    if (!itinerary) {
      return res.status(404).json({ error: 'Itinerary not found' });
    }
    res.json(itinerary);
  } catch (error) {
    console.error('Error fetching itinerary:', error);
    res.status(500).json({ error: 'Failed to retrieve itinerary' });
  }
});

app.patch('/api/itineraries/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status || !['Upcoming', 'Completed', 'Cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }

  try {
    const itinerary = await getItineraryById(id);
    if (!itinerary) {
      return res.status(404).json({ error: 'Itinerary not found.' });
    }

    await updateItineraryStatus(id, status);
    res.json({ success: true, message: `Status updated to ${status}.`, status });
  } catch (error) {
    console.error('Error updating status:', error);
    res.status(500).json({ error: 'Failed to update status.' });
  }
});

app.delete('/api/itineraries/:id', async (req, res) => {
  try {
    await deleteItinerary(req.params.id);
    res.json({ success: true, message: 'Itinerary deleted.' });
  } catch (error) {
    console.error('Error deleting itinerary:', error);
    res.status(500).json({ error: 'Failed to delete itinerary' });
  }
});

app.post('/api/itineraries', async (req, res) => {
  const { fromLocation, destination, travelDate, duration, budget, interests, vibes, transportation, travelers } = req.body;

  if (!destination || !fromLocation || !travelDate || !duration || !budget || !interests || !vibes || !transportation || !travelers) {
    return res.status(400).json({ error: 'Missing required parameters.' });
  }

  const id = 'trip_' + Date.now() + Math.random().toString(36).substr(2, 5);
  const numTravelers = parseInt(travelers) || 1;
  const initialStatus = 'Upcoming';

  try {
    let itineraryData = null;

    if (geminiApiKey) {
      console.log('Generating itinerary using Gemini API...');
      try {
        itineraryData = await generateWithGemini(
          geminiApiKey,
          fromLocation,
          destination,
          travelDate,
          duration,
          budget,
          interests,
          vibes,
          transportation,
          numTravelers
        );
      } catch (aiError) {
        console.error('Gemini API call failed, falling back to dynamic mock generator:', aiError);
        itineraryData = generateMockItinerary(fromLocation, destination, travelDate, duration, budget, interests, vibes, transportation, numTravelers);
      }
    } else {
      console.log('No Gemini API Key provided, generating via dynamic mock generator...');
      itineraryData = generateMockItinerary(fromLocation, destination, travelDate, duration, budget, interests, vibes, transportation, numTravelers);
    }

    // Save to database
    await saveItinerary({
      id,
      fromLocation,
      destination,
      travelDate,
      duration,
      budget,
      interests,
      vibes,
      transportation,
      travelers: numTravelers,
      status: initialStatus,
      itineraryData
    });

    res.json({
      id,
      fromLocation,
      destination,
      travelDate,
      duration,
      budget,
      interests,
      vibes,
      transportation,
      travelers: numTravelers,
      status: initialStatus,
      itineraryData
    });
  } catch (error) {
    console.error('Error generating/saving itinerary:', error);
    res.status(500).json({ error: 'Failed to generate itinerary.' });
  }
});

// Gemini generator supporting flights, trains, buses, cars and departure location
async function generateWithGemini(apiKey, fromLocation, destination, travelDate, duration, budget, interests, vibes, transportation, travelers) {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-1.5-flash',
    generationConfig: { responseMimeType: 'application/json' }
  });

  const prompt = `
    Generate a detailed travel itinerary for a trip departing from:
    From Location: ${fromLocation}
    To Destination: ${destination}
    Travel Date: ${travelDate}
    Duration: ${duration} days
    Budget level: ${budget}
    Number of Travelers: ${travelers}
    Preferred Transportation Mode: ${transportation}
    Interests: ${interests.join(', ')}
    Vibe preferences: ${vibes.join(', ')}

    Guidelines:
    1. Specifically adapt daily plans and schedules to support the vibes: ${vibes.join(', ')}.
       For example, if 'Flight' is selected, include details on airport transfers starting from ${fromLocation}, arrival flight details in ${destination}, check-in schedules, or short domestic hop flights.
       If 'Train' is selected, include details about departing from ${fromLocation}'s main station and arriving at ${destination}'s central terminal.
       If 'Bus' is selected, outline regional coach transit.
       If 'Car' is selected, design it as a road trip starting from ${fromLocation} with scenic driving segments.
    2. Estimated costs and hotel pricing should scale reasonably for ${travelers} travelers and a ${budget} budget.
    3. Include transportation details between activities fitting: ${transportation}.
    4. Provide exactly 3 local hotel options ranging from Budget, Moderate, to Luxury, with pricing formatted as "X per night".
    5. Each hotel, restaurant, and activity must have a Google Maps search URL following this exact format:
       "https://www.google.com/maps/search/?api=1&query=Venue+Name+City+Country"
    6. For image URLs, use high-quality Unsplash source photos. Select realistic IDs from the following sample list or similar valid travel layouts:
       - Default Hotel: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600&auto=format&fit=crop&q=80"
       - Resort Hotel: "https://images.unsplash.com/photo-1582719508461-905c673771fd?w=600&auto=format&fit=crop&q=80"
       - City/Tokyo: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600&auto=format&fit=crop&q=80"
       - Paris/Europe: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&auto=format&fit=crop&q=80"
       - Nature/Adventure: "https://images.unsplash.com/photo-1507628427793-ac7627c9c8c7?w=600&auto=format&fit=crop&q=80"
       - Beach/Resort: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&auto=format&fit=crop&q=80"
       - Historic landmark: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&auto=format&fit=crop&q=80"

    Return ONLY a JSON object matching this exact schema:
    {
      "tripSummary": "A brief engaging summary of the trip from ${fromLocation} to ${destination} starting on ${travelDate} highlighting the selected vibes (${vibes.join(', ')}).",
      "estimatedTotalCost": "Estimated total cost breakdown (e.g. $800 - $1200 total for ${travelers} people)",
      "weather": {
        "tempRange": "Average temperature range (e.g. 22°C - 28°C)",
        "condition": "General condition (e.g. Sunny / Windy / Tropical)",
        "seasonalTip": "A helpful dressing/packing suggestion based on the climate."
      },
      "hotels": [
        {
          "name": "Hotel Name",
          "description": "Short description of the property & amenities matching the vibes.",
          "costPerNight": "e.g. $140 per night",
          "mapsUrl": "Google Maps search link",
          "image": "Unsplash image URL from guidelines"
        }
      ],
      "transportDetails": {
        "type": "${transportation}",
        "nameNumber": "Provide transport name and id e.g. United Airlines UA-234, EuroStar Express #9123, Greyhound Service #G-84",
        "departureTime": "Departure time (e.g. 08:30 AM)",
        "arrivalTime": "Arrival time (e.g. 11:45 AM)",
        "duration": "Total journey travel duration (e.g. 3h 15m)",
        "route": "${fromLocation} to ${destination}",
        "boardingPoint": "Specific boarding terminal or station",
        "dropoffPoint": "Specific drop-off terminal or station",
        "seatClass": "Seat details, coach number, or self-drive details for ${travelers} travelers",
        "fare": "Estimated transit ticket fare for ${travelers} travelers",
        "status": "Either 'On Time' or 'Delayed'"
      },
      "days": [
        {
          "dayNumber": 1,
          "theme": "Theme or highlight of the day matching the vibe",
          "activities": [
            {
              "time": "09:00 AM",
              "title": "Activity name",
              "description": "Short description of what to see or do.",
              "duration": "Duration (e.g. 2 hours)",
              "cost": "Cost (e.g. Free, $15, etc.)",
              "transit": "Transit description to the next activity using ${transportation}",
              "mapsUrl": "Google Maps search link",
              "image": "Unsplash image URL from guidelines"
            }
          ],
          "meals": {
            "lunch": {
              "name": "Lunch Venue Suggestion",
              "description": "Short description of what to eat or the vibe.",
              "mapsUrl": "Google Maps search link"
            },
            "dinner": {
              "name": "Dinner Venue Suggestion",
              "description": "Short description of what to eat or the vibe.",
              "mapsUrl": "Google Maps search link"
            }
          }
        }
      ],
      "packingList": ["item 1", "item 2"],
      "travelTips": ["tip 1", "tip 2"]
    }
  `;

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();
  return JSON.parse(responseText);
}

// Fallback high-fidelity mock generator using mockData.js with tag filters
function generateMockItinerary(fromLocation, destination, travelDate, duration, budget, interests, vibes, transportation, travelers) {
  const countryInfo = getCountryData(destination);

  // Filter hotels based on budget level
  const scaledHotels = countryInfo.hotels.map(h => {
    let multiplier = 1;
    if (travelers > 2) multiplier = 2; // bigger or double rooms
    const scaledPrice = h.costPerNight * multiplier;
    return {
      name: h.name,
      description: h.description,
      costPerNight: `$${scaledPrice} per night`,
      mapsUrl: h.mapsUrl,
      image: h.image
    };
  });

  const itinerary = {
    tripSummary: `Travel from ${fromLocation} to ${destination} starting on ${travelDate}. Styled as a ${vibes.join(', ')} escape. ${countryInfo.summary}`,
    estimatedTotalCost: calculateEstimatedCost(budget, duration, travelers),
    weather: countryInfo.weather,
    hotels: scaledHotels,
    transportDetails: generateMockTransportDetails(fromLocation, destination, transportation, budget, travelers),
    days: [],
    packingList: countryInfo.packing,
    travelTips: countryInfo.tips
  };

  // Compile activities filtered by Interests and Vibes tags
  let activityPool = [];
  const matchTags = [...interests, ...vibes].map(t => t.toLowerCase());

  // Filter attractions matching tags
  const matchingAttractions = countryInfo.attractions.filter(att => 
    att.tags && att.tags.some(tag => 
      matchTags.some(mt => mt.includes(tag) || tag.includes(mt))
    )
  );

  if (matchingAttractions.length > 0) {
    activityPool = matchingAttractions;
  } else {
    activityPool = countryInfo.attractions;
  }

  // Generate day plans
  for (let i = 1; i <= duration; i++) {
    const dayTheme = getDayTheme(i, interests, vibes);
    const dayActivities = [];
    const times = ["09:00 AM", "01:30 PM", "06:30 PM"];

    for (let a = 0; a < 3; a++) {
      const rawActivity = activityPool[(i * 3 + a) % activityPool.length];
      
      let baseCost = 0;
      if (budget === 'Moderate') baseCost = 15;
      if (budget === 'Luxury') baseCost = 45;
      const scaledCost = baseCost * travelers;

      dayActivities.push({
        time: times[a],
        title: rawActivity.title,
        description: rawActivity.desc,
        duration: a === 1 ? "3 hours" : "2 hours",
        cost: scaledCost === 0 ? "Free" : `$${scaledCost} for ${travelers} travelers`,
        transit: getTransitText(transportation, fromLocation, i, a),
        mapsUrl: rawActivity.mapsUrl,
        image: rawActivity.image
      });
    }

    const budgetKey = budget.toLowerCase();
    const meals = countryInfo.meals[budgetKey] || countryInfo.meals.moderate;

    itinerary.days.push({
      dayNumber: i,
      theme: dayTheme,
      activities: dayActivities,
      meals: {
        lunch: meals.lunch,
        dinner: meals.dinner
      }
    });
  }

  return itinerary;
}

function generateMockTransportDetails(fromLocation, destination, transportation, budget, travelers) {
  const status = Math.random() > 0.15 ? 'On Time' : 'Delayed';
  
  if (transportation === 'Flight') {
    const flightNo = 'AP-' + Math.floor(100 + Math.random() * 900);
    const fare = budget === 'Budget' ? 85 : budget === 'Moderate' ? 180 : 450;
    const seatClass = budget === 'Budget' ? 'Economy' : budget === 'Moderate' ? 'Premium Economy' : 'Business Class';
    const seats = Array.from({length: travelers}, (_, i) => `${10 + i}${String.fromCharCode(65 + (i % 6))}`).join(', ');
    
    return {
      type: 'Flight',
      nameNumber: `AeroPlan AI ${flightNo}`,
      departureTime: '08:30 AM',
      arrivalTime: '11:45 AM',
      duration: '3h 15m',
      route: `${fromLocation} ➔ ${destination}`,
      boardingPoint: `${fromLocation} International Terminal 2 (Gate 14)`,
      dropoffPoint: `${destination} Terminal 3 Arrivals`,
      seatClass: `Seats: ${seats} (${seatClass})`,
      fare: `$${fare * travelers}`,
      status
    };
  }
  
  if (transportation === 'Train') {
    const trainNo = Math.floor(12000 + Math.random() * 9000);
    const fare = budget === 'Budget' ? 12 : budget === 'Moderate' ? 35 : 120;
    const seatClass = budget === 'Budget' ? 'Second Seating (2S)' : budget === 'Moderate' ? 'AC 3-Tier (3A)' : 'AC First Class (1A)';
    const coach = budget === 'Budget' ? 'D' : 'B';
    const seats = Array.from({length: travelers}, (_, i) => `Coach ${coach}${1 + Math.floor(i/4)}, Berth ${15 + i}`).join(', ');
    
    return {
      type: 'Train',
      nameNumber: `RailExpress #${trainNo}`,
      departureTime: '06:15 AM',
      arrivalTime: '02:30 PM',
      duration: '8h 15m',
      route: `${fromLocation} ➔ ${destination}`,
      boardingPoint: `${fromLocation} Junction Station (Platform 4)`,
      dropoffPoint: `${destination} Central Terminus`,
      seatClass: `${seatClass} - ${seats}`,
      fare: `$${fare * travelers}`,
      status
    };
  }
  
  if (transportation === 'Bus') {
    const busNo = 'CL-' + Math.floor(400 + Math.random() * 500);
    const fare = budget === 'Budget' ? 8 : budget === 'Moderate' ? 22 : 65;
    const seatClass = budget === 'Budget' ? 'Standard Seating' : budget === 'Moderate' ? 'Luxury Semi-Sleeper' : 'Premium VIP Sleeper';
    const seats = Array.from({length: travelers}, (_, i) => `Seat ${8 + i}`).join(', ');
    
    return {
      type: 'Bus',
      nameNumber: `CityLink Autobus ${busNo}`,
      departureTime: '09:45 AM',
      arrivalTime: '05:15 PM',
      duration: '7h 30m',
      route: `${fromLocation} ➔ ${destination}`,
      boardingPoint: `${fromLocation} Inter-State Bus Terminus (Bay 11)`,
      dropoffPoint: `${destination} Municipal Transit Stand`,
      seatClass: `${seatClass} - ${seats}`,
      fare: `$${fare * travelers}`,
      status
    };
  }
  
  // Car
  const carReg = 'MH-' + Math.floor(10 + Math.random() * 89) + '-' + String.fromCharCode(65 + Math.floor(Math.random()*26)) + String.fromCharCode(65 + Math.floor(Math.random()*26)) + '-' + Math.floor(1000 + Math.random()*8999);
  const fare = budget === 'Budget' ? 25 : budget === 'Moderate' ? 55 : 150;
  const carClass = budget === 'Budget' ? 'Economy Hatchback (Self-Drive)' : budget === 'Moderate' ? 'Premium SUV (Self-Drive)' : 'Luxury Sedan (Chauffeur)';
  
  return {
    type: 'Car',
    nameNumber: `SwiftRent ${carReg}`,
    departureTime: '07:00 AM',
    arrivalTime: '01:30 PM',
    duration: '6h 30m',
    route: `${fromLocation} ➔ ${destination}`,
    boardingPoint: `${fromLocation} Pick-up Garage Point`,
    dropoffPoint: `${destination} Hotel Delivery Terminal`,
    seatClass: `${carClass}`,
    fare: `$${fare * travelers}`,
    status
  };
}

function calculateEstimatedCost(budget, duration, travelers) {
  let costPerDay = 60;
  if (budget === 'Moderate') costPerDay = 150;
  if (budget === 'Luxury') costPerDay = 450;
  
  const total = costPerDay * duration * travelers;
  return `$${total - Math.round(total * 0.1)} - $${total + Math.round(total * 0.1)} total for ${travelers} ${travelers === 1 ? 'person' : 'people'}`;
}

function getTransitText(transportation, fromLocation, dayIndex, actIndex) {
  if (dayIndex === 1 && actIndex === 0) {
    if (transportation === 'Flight') {
      return `Board your flight departing from ${fromLocation}. Transit from airport arrivals terminal via private shuttle.`;
    }
    if (transportation === 'Train') {
      return `Board your express train from ${fromLocation} railway hub. Arrive at destination terminal.`;
    }
    if (transportation === 'Bus') {
      return `Catch the regional coach bus from ${fromLocation} transit terminal.`;
    }
    if (transportation === 'Car') {
      return `Depart from ${fromLocation} in your rental car. Start your scenic road trip.`;
    }
  }

  switch (transportation) {
    case 'Flight':
      return "Take a rapid domestic flight or catch airport express transit.";
    case 'Train':
      return "Take local rail connections (approx. 15 mins).";
    case 'Bus':
      return "Ride regional municipal bus routes (approx. 20 mins).";
    case 'Car':
      return "Drive 10 minutes and locate nearby public parking garages.";
    default:
      return "Transit to next stop.";
  }
}

function getDayTheme(dayNum, interests, vibes) {
  const themes = [
    "Exploring Landmark History & Icons",
    "Scenic Heights & Cultural Discovery",
    "Relaxed Nature Walks & Beach Vibe",
    "Spiritual Sanctuary & Local Culinary Walk",
    "Adventure Hikes & Evening Vistas",
    "Market Browsing & Sunset Dining"
  ];
  
  let vibeFocus = "";
  if (vibes.length > 0) {
    vibeFocus = ` (${vibes[dayNum % vibes.length]} style)`;
  }

  return themes[(dayNum - 1) % themes.length] + vibeFocus;
}

// Start Server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
