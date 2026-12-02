import * as yup from "yup";

export const wastageRecipeMaterialSchema = yup.object().shape({
    rawMaterialId: yup.string().required(),
    rawMaterialName: yup.string().optional(),
    unitOfMeasure: yup.string().optional(),
    perUnitQty: yup.number().min(0).default(0),
    currentStock: yup.number().min(0).default(0),
    quantityWasted: yup
        .number()
        .transform((v, o) => (o === "" || o == null ? 0 : v))
        .min(0, "Cannot be negative")
        .required("Required"),
});

export const createWastageSchema = yup.object().shape({
    rawMaterialId: yup.string().required("Please select an item"),
    quantityWasted: yup
        .number()
        .transform((v, o) => (o === "" || o == null ? 0 : v))
        .moreThan(0, "Quantity must be greater than 0")
        .required("Quantity is required"),
    source: yup
        .string()
        .oneOf(["WAREHOUSE", "TRANSIT", "GENERAL"])
        .required("Damage source is required"),
    reason: yup.string().optional().default(""),
    recipeMaterials: yup.array().of(wastageRecipeMaterialSchema).optional().default([]),
});

export type CreateWastageFormValues = yup.InferType<typeof createWastageSchema>;