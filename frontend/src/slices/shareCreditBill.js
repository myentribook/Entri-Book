import { createSlice } from "@reduxjs/toolkit";

const shareCreditBillSlice = createSlice({
    name: "shareCreditBill",
    initialState: {
        loading: false,
        error: null,
        message: null,
        data: null
    },
    reducers: {
        shareCreditBillRequest(state) {
            state.loading = true;
            state.error = null;
            state.message = null;
            state.data = null;
        },
        shareCreditBillSuccess(state, action) {
            state.loading = false;
            state.error = null;
            state.message = action?.payload?.message || "Credit Bill Shared Successfully";
            state.data = action?.payload?.data || null;
        },
        shareCreditBillFailure(state, action) {
            state.loading = false;
            state.error = action?.payload || "Failed to send WhatsApp credit message";
            state.message = null;
        },
        clearShareCreditBillState(state) {
            state.error = null;
            state.message = null;
            state.data = null;
        },
        resetCreditBill(state) {
            state.loading = false;
            state.error = null;
            state.message = null;
            state.data = null;
        }
    }
});

export const {
    shareCreditBillFailure,
    shareCreditBillRequest,
    shareCreditBillSuccess,
    clearShareCreditBillState,
    resetCreditBill
} = shareCreditBillSlice.actions;

export default shareCreditBillSlice.reducer;