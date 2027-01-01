// Default menu. Management can change price and sold-out state per demo visitor.
export type Dish = { id: string; name: string; bangla: string; text: string; price: number; course: "Small plates" | "From the river and the fire" | "Sweet and tea"; heat: 0 | 1 | 2 };
export type MenuDish = Dish & { soldOut: boolean };

export const COURSES: Dish["course"][] = ["Small plates", "From the river and the fire", "Sweet and tea"];

export const DISHES: Dish[] = [
  { id: "prawns", course: "Small plates", name: "Shatkora king prawns", bangla: "Chingri", price: 11.5, heat: 1, text: "Charred prawns glazed with shatkora, the sharp citrus of Sylhet." },
  { id: "bharta", course: "Small plates", name: "Smoked aubergine bharta", bangla: "Begun bharta", price: 7.5, heat: 1, text: "Flame-roasted aubergine, mustard oil, red onion and puffed rice." },
  { id: "ilish", course: "From the river and the fire", name: "Hilsa in mustard", bangla: "Shorshe ilish", price: 21, heat: 2, text: "The river fish of Bengal, simmered in ground mustard and green chilli." },
  { id: "beef", course: "From the river and the fire", name: "Shatkora beef", bangla: "Shatkora gosht", price: 18.5, heat: 2, text: "Beef cooked slowly until dark, lifted with shatkora rind." },
  { id: "malai", course: "From the river and the fire", name: "Coconut prawn curry", bangla: "Chingri malai", price: 19, heat: 0, text: "Large prawns in coconut milk with cardamom and bay." },
  { id: "chicken", course: "From the river and the fire", name: "Charcoal chicken", bangla: "Kacha morich murgi", price: 16.5, heat: 1, text: "Marinated overnight, finished over charcoal with charred lime." },
  { id: "doi", course: "Sweet and tea", name: "Set yoghurt with date jaggery", bangla: "Mishti doi", price: 6, heat: 0, text: "Set in clay, so it arrives thick and cool." },
  { id: "pitha", course: "Sweet and tea", name: "Steamed rice cakes", bangla: "Bhapa pitha", price: 6.5, heat: 0, text: "Rice flour, coconut and date jaggery, steamed to order." },
  { id: "tea", course: "Sweet and tea", name: "Seven-layer tea", bangla: "Shat ronger cha", price: 4.5, heat: 0, text: "The layered tea of Sreemangal. Look first, then drink." },
];
