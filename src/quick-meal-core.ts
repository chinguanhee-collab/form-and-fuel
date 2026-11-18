import type { Meal } from "./model";
export function scaleMeal(
  meal: Meal,
  multiplier: number,
  id: string,
  date: string,
): Meal {
  if (!Number.isFinite(multiplier) || multiplier < 0.25 || multiplier > 4)
    throw Error("Choose a portion from 0.25 to 4.");
  return {
    ...meal,
    id,
    date,
    calories: Math.round(meal.calories * multiplier),
    protein: Math.round(meal.protein * multiplier * 10) / 10,
    carbs: Math.round(meal.carbs * multiplier * 10) / 10,
    fat: Math.round(meal.fat * multiplier * 10) / 10,
  };
}
