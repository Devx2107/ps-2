# API rate limiting

High-risk registration, OTP, payment-order, and socket bridge endpoints now have request limits. The Next.js limiter is an in-memory per-instance stopgap; deployments with multiple instances should replace it with a shared store such as Upstash Redis so limits apply consistently across instances.

Current limits include:

- Registration: 5 attempts per client address in 10 minutes.
- Email OTP verification: 5 attempts per email/address pair in 10 minutes.
- Pickup/drop OTP send: 3 requests per address in 10 minutes.
- Pickup/drop OTP verification: 5 attempts per address in 10 minutes.
- Payment order creation: 10 requests per address per minute.
- Socket `/emit`: 30 requests per IP per minute.

Rate limiting supplements authentication and authorization; it does not replace them.
