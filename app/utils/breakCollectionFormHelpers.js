// app/utils/breakCollectionFormHelpers.js

export const createBreakCollectionFormData = (formState) => {
  const formData = new FormData();
  const shop = 'bundle-ai.myshopify.com';
  
  // Basic fields
  formData.append("shop", shop);
  formData.append("title", formState.title);
  formData.append("name", formState.name);
  formData.append("headerText", formState.headerText);
  // status, startDate, and endDate fields were removed from BreakCollection table
  formData.append("placement", formState.placement);
  
  // Selected items (products/collections)
  if (formState.selectedItems) {
    formData.append("selectedItems", JSON.stringify(formState.selectedItems));
  }
  
  // Selected breaks
  if (formState.selectedBreaks) {
    formData.append("selectedBreaks", JSON.stringify(formState.selectedBreaks));
  }
  
  return formData;
};

export const validateBreakCollectionForm = (formState) => {
  const errors = [];
  
  if (!formState.title?.trim()) {
    errors.push("Title is required");
  }
  
  if (!formState.name?.trim()) {
    errors.push("Name is required");
  }
  
  if (!formState.selectedBreaks || formState.selectedBreaks.length === 0) {
    errors.push("At least one break must be selected");
  }
  
  return errors;
};

export const transformBreakCollectionData = (breakCollection) => {
  return {
    id: breakCollection.id,
    title: breakCollection.title,
    name: breakCollection.name,
    headerText: breakCollection.headerText,
    // status, startDate, and endDate fields were removed from BreakCollection table
    placement: breakCollection.placement,
    selectedItems: breakCollection.selectedItems,
    breaks: breakCollection.breaks?.map(breakItem => ({
      id: breakItem.break.id,
      title: breakItem.break.title,
      status: breakItem.break.status,
      order: breakItem.order,
      products: breakItem.break.products,
      colorSettings: breakItem.break.colorSettings,
      percentSavings: breakItem.break.percentSavings,
      freeShipping: breakItem.break.freeShipping,
      subscribeEnabled: breakItem.break.subscribeEnabled,
      labelOption: breakItem.break.labelOption,
      customLabel: breakItem.break.customLabel
    })) || [],
    createdAt: breakCollection.createdAt,
    updatedAt: breakCollection.updatedAt
  };
};