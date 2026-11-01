import React, { useEffect, useRef, useState } from "react";
import {
  formatPrice,
  hasDishImage,
  imageForDish,
  sortMenuItems,
} from "../dishCatalog.js";
import { DishDialog } from "./DishDialog.jsx";

export function DishExperience({
  items,
  loading,
  error,
  orderingAvailable,
  onAdd,
  onOpenCart,
}) {
  // This presentation uses the shared API menu and sends add/open actions back to App's pickup-order hook.
  const dishes = sortMenuItems(items);
  const dishesWithImages = dishes.filter((dish) => hasDishImage(dish.name));
  const galleryDishes = dishesWithImages.length > 0 ? dishesWithImages : dishes;
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [selectedDish, setSelectedDish] = useState(null);
  const returnFocusRef = useRef(null);
  const featuredDish = galleryDishes[featuredIndex];

  useEffect(() => {
    if (featuredIndex >= galleryDishes.length) setFeaturedIndex(0);
  }, [featuredIndex, galleryDishes.length]);

  return (
    <>
      <div className="mq" aria-hidden="true">
        <div className="mq-in">
          {["Wood-fired", "Seasonal", "Two farms", "Forty seats"].map(
            (phrase, index) => (
              <span key={`${phrase}-${index}`}>{phrase}</span>
            ),
          )}
          {["Wood-fired", "Seasonal", "Two farms", "Forty seats"].map(
            (phrase, index) => (
              <span key={`repeat-${phrase}-${index}`}>{phrase}</span>
            ),
          )}
        </div>
      </div>

      <section className="gal" id="dishes" aria-label="Signature dishes">
        <div className="gal-head">
          <h2>Signature plates</h2>
          <p>Swipe to explore the menu</p>
        </div>
        {loading && galleryDishes.length === 0 ? (
          <p className="wrap" role="status">
            Loading dishes…
          </p>
        ) : error && galleryDishes.length === 0 ? (
          <p className="wrap" role="status">
            Dishes are unavailable. Check that the menu service is running.
          </p>
        ) : galleryDishes.length === 0 ? (
          <p className="wrap">There are no dishes on the menu right now.</p>
        ) : (
          <div className="gal-track">
            {galleryDishes.map((dish) => (
              <button
                className="gal-card"
                type="button"
                key={dish.id}
                onClick={(event) => {
                  returnFocusRef.current = event.currentTarget;
                  setSelectedDish(dish);
                }}
              >
                <div className="gal-art">
                  <img src={imageForDish(dish.name)} alt="" loading="lazy" />
                </div>
                <span className="dish-name" role="heading" aria-level="3">
                  {dish.name}
                </span>
                <span className="dish-description">{dish.description}</span>
                <span className="price">{formatPrice(dish.price)}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="sec" id="plate3d">
        <div className="wrap">
          <h2>From the pass</h2>
          {loading && galleryDishes.length === 0 ? (
            <p role="status">Loading the menu…</p>
          ) : error && galleryDishes.length === 0 ? (
            <p role="status">The featured dishes are temporarily unavailable.</p>
          ) : featuredDish ? (
            <>
              <div className="gl">
                <div className="gl-photo">
                  <img
                    src={imageForDish(featuredDish.name)}
                    alt=""
                    key={featuredDish.id}
                  />
                </div>
                <div className="gl-copy">
                  <span className="gl-index">
                    {String(featuredIndex + 1).padStart(2, "0")} /{" "}
                    {String(galleryDishes.length).padStart(2, "0")}
                  </span>
                  <h3>{featuredDish.name}</h3>
                  <p>{featuredDish.description}</p>
                  <span className="gl-price">
                    {formatPrice(featuredDish.price)}
                  </span>
                </div>
              </div>
              <div className="gl-ui">
                <div id="gl-b" role="group" aria-label="Choose a featured dish">
                  {galleryDishes.map((dish, index) => (
                    <button
                      type="button"
                      key={dish.id}
                      aria-pressed={index === featuredIndex}
                      onClick={() => setFeaturedIndex(index)}
                    >
                      {dish.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p>There are no dishes on the menu right now.</p>
          )}
        </div>
      </section>

      <DishDialog
        dish={selectedDish}
        returnFocusElement={returnFocusRef.current}
        orderingAvailable={orderingAvailable}
        onClose={() => setSelectedDish(null)}
        onAdd={(dish) => {
          onAdd(dish);
          setSelectedDish(null);
          onOpenCart();
        }}
      />
    </>
  );
}
