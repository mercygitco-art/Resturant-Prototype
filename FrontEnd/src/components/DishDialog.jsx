import React, { useEffect, useRef } from "react";
import { formatPrice, imageForDish } from "../dishCatalog.js";

export function DishDialog({ dish, onClose, onAdd, orderingAvailable }) {
  const dialogRef = useRef(null);

  // Keep the native modal's open state synchronized with the selected dish in DishExperience.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (dish && !dialog.open) {
      dialog.showModal();
    } else if (!dish && dialog.open) {
      dialog.close();
    }
  }, [dish]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="dlg-t"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {dish && (
        <div className="dlg-in">
          <div className="dlg-art">
            <img src={imageForDish(dish.name)} alt="" />
          </div>
          <div className="dlg-txt">
            <h3 id="dlg-t">{dish.name}</h3>
            <p>{formatPrice(dish.price)}</p>
            <dl>
              <dt>Description</dt>
              <dd>{dish.description}</dd>
              <dt>Dietary information</dt>
              <dd>
                {dish.dietaryTags?.length
                  ? dish.dietaryTags.join(", ")
                  : "Ask our team for details."}
              </dd>
            </dl>
            <div className="dlg-act">
              <button
                type="button"
                disabled={!orderingAvailable}
                onClick={() => onAdd(dish)}
              >
                {orderingAvailable ? "Add to order" : "Ordering unavailable offline"}
              </button>
              <button type="button" className="ghost" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
