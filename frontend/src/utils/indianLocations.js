import { State, City } from "country-state-city";

export const DEFAULT_COUNTRY = "India";

export function getIndianStates() {
  return State.getStatesOfCountry("IN")
    .map((state) => ({
      name: state.name,
      isoCode: state.isoCode,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getCitiesByState(stateNameOrCode) {
  if (!stateNameOrCode) return [];

  const states = State.getStatesOfCountry("IN");
  const matchedState = states.find(
    (s) =>
      s.isoCode === stateNameOrCode ||
      s.name.toLowerCase() === String(stateNameOrCode).toLowerCase()
  );

  if (!matchedState) return [];

  return City.getCitiesOfState("IN", matchedState.isoCode)
    .map((city) => city.name)
    .sort((a, b) => a.localeCompare(b));
}
