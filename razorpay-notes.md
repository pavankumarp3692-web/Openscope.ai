Razorpay implementation notes (verified 2026-12-20)

Sources:
- https://razorpay.com/docs/developer-tools/integrations/standard-checkout/
- https://razorpay.com/docs/us/payments/subscriptions/integration-guide
- https://razorpay.com/docs/us/api/payments/subscriptions/create-subscription
- https://razorpay.com/docs/api/payments/subscriptions/cancel-subscription

Facts used:
- Create payment/subscription objects server-side; load checkout.js in the browser.
- Standard payment signatures use HMAC-SHA256 and must be verified server-side.
- Subscription checkout returns razorpay_payment_id, razorpay_subscription_id, and razorpay_signature; subscription verification signs payment_id|subscription_id with the Razorpay secret.
- A subscription requires a plan_id and either total_count or end_at. Razorpay documents POST /v1/subscriptions and supports start_at, customer_notify, addons, and notes.
- Razorpay subscription cancellation supports POST /v1/subscriptions/{id}/cancel with cancel_at_cycle_end.
- UPI is supported through Razorpay Checkout; the current UI is configured to focus checkout on UPI/UPI AutoPay.
- Payment settlement goes to the Razorpay merchant account associated with the configured keys; a 50/50 split would require a separate verified linked account and Razorpay Route/marketplace setup.
