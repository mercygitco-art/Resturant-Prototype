const categoryOrder = new Map([
  ["start", 0],
  ["fire", 1],
  ["end", 2],
]);

const dishImages = [
  [["sea bream"], "/images/dish-sea-bream.jpg"],
  [["lamb"], "/images/dish-lamb.jpg"],
  [["mushroom", "hen of the woods"], "/images/dish-mushrooms.jpg"],
  [["beetroot"], "/images/dish-beetroot.jpg"],
  [["honey tart"], "/images/dish-honey-tart.jpg"],
  [["pea soup"], "/images/dish-pea-soup.jpg"],
];

export function sortMenuItems(items) {
  return [...items].sort((left, right) => {
    const categoryDifference =
      (categoryOrder.get(left.category) ?? Number.MAX_SAFE_INTEGER) -
      (categoryOrder.get(right.category) ?? Number.MAX_SAFE_INTEGER);
    return categoryDifference || left.name.localeCompare(right.name);
  });
}

export function imageForDish(name) {
  const normalizedName = name.toLowerCase();
  return (
    dishImages.find(([keywords]) =>
      keywords.some((keyword) => normalizedName.includes(keyword)),
    )?.[1] || "/images/chef-flame.png"
  );
}

export function hasDishImage(name) {
  return dishImages.some(([keywords]) =>
    keywords.some((keyword) => name.toLowerCase().includes(keyword)),
  );
}

export function formatPrice(price) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(price);
}
