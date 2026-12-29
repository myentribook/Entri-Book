import { createSlice } from '@reduxjs/toolkit';

const billSlice = createSlice({
    name: "Billing",
    initialState: {
        loading: false,
        bills: [],
        error: null,
        message: null,
        openingLoading: false,
        openingError: null,
        openingMessage: null
    },
    reducers: {
        billRequest(state) {
            state.loading = true;
            state.error = null;
        },
        billSuccess(state, action) {
            state.loading = false;
            state.bills = Array.isArray(action.payload?.bills)
                ? action.payload.bills
                : Array.isArray(action.payload)
                    ? action.payload
                    : [];
            state.error = null;
        },
        billFailure(state, action) {
            state.loading = false;
            state.error = action.payload ?? null;
        },
        billActionRequest(state) {
            state.loading = true;
            state.error = null;
            state.message = null;
        },
        billActionSuccess(state, action) {
            state.loading = false;
            state.message = action.payload?.message ?? null;
            state.error = null;
        },
        billActionFailure(state, action) {
            state.loading = false;
            state.error = action.payload ?? null;
        },
        openingBillRequest(state) {
            state.openingLoading = true;
            state.openingError = null;
            state.openingMessage = null;
        },
        openingBillSuccess(state, action) {
            state.openingLoading = false;
            state.openingMessage = action.payload?.message ?? 'Opening credit bill created successfully';
            state.openingError = null;
        },
        openingBillFailure(state, action) {
            state.openingLoading = false;
            state.openingError = action.payload ?? null;
        },
        clearBillState(state) {
            state.error = null;
            state.message = null;
            state.openingError = null;
            state.openingMessage = null;
        },
        resetBill(state) {
            state.bills = [];
            state.loading = false;
            state.error = null;
            state.message = null;
            state.openingLoading = false;
            state.openingError = null;
            state.openingMessage = null;
        }
    }
});

export const {
    billRequest,
    billSuccess,
    billFailure,
    billActionRequest,
    billActionSuccess,
    billActionFailure,
    openingBillRequest,
    openingBillSuccess,
    openingBillFailure,
    clearBillState,
    resetBill
} = billSlice.actions;

export default billSlice.reducer;