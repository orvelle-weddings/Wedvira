# WEDVIRA Android / Google Play release draft

## Recommended packaging

The repository currently contains a mobile-first Next.js web app and PWA manifest/service-worker assets, but no native Android project, Capacitor project, Expo project, Gradle wrapper or Android App Bundle.

Recommended first Android release: a Trusted Web Activity (TWA) wrapper around the existing production WEDVIRA PWA. This reuses the existing customer/vendor web workflows and avoids maintaining a second frontend. It still requires a permanent Android application ID, signing/upload key and verified Digital Asset Links association.

## Proposed Play listing

- App name: WEDVIRA — Wedding Planning
- Short description: Plan weddings, discover vendors and manage wedding enquiries.
- Category: Lifestyle
- Website: https://www.wedvira.com
- Developer contact: info.wedvira@gmail.com
- Privacy policy URL: https://www.wedvira.com/privacy (draft on the development branch; not approved for production yet)

### Full description draft

WEDVIRA brings wedding planning and service discovery together.

Explore wedding service categories, browse vendor profiles and send structured enquiries with your event date, city, guest estimate, budget and requirements. Keep important planning details together and communicate with relevant wedding professionals.

Wedding professionals can create business profiles, present their services and manage incoming enquiries. Vendor visibility and enquiry sharing are subject to WEDVIRA's verification and customer-consent controls.

Before confirming a booking, customers should verify availability, scope, deliverables, prices, payment terms and cancellation conditions directly with the vendor.

WEDVIRA is a wedding marketplace and planning platform. Vendor services are provided by the respective vendors.

### Feature bullets

- Explore wedding service categories and vendor listings.
- Submit structured wedding enquiries.
- Keep event date, city, guest estimate, budget and requirements together.
- Let wedding professionals create and manage business profiles.
- Share enquiry details with vendors only when the customer opts in.
- Review vendor responses and confirm booking details directly with the vendor.

## Release inputs still required

1. **Permanent Android application ID:** proposed value is `com.wedvira.app`; owner confirmation is required before creating the Play app because the package ID cannot be changed after publication.
2. **Signing/upload key:** generate and store securely outside the repository. Never commit the keystore or passwords.
3. **Digital Asset Links:** publish `/.well-known/assetlinks.json` with the final package ID and SHA-256 signing-certificate fingerprint.
4. **Google Play Console:** owner/developer account access, app creation, testing-track submission and final release approval.
5. **Store graphics:** 512×512 app icon, 1024×500 feature graphic and current-device screenshots of the actual app.
6. **App access:** provide reviewer instructions and a safe test account if login is required.
7. **Data Safety:** complete only after verifying the production app's exact data collection, sharing, retention, security and account-deletion behavior.
8. **Privacy / Terms:** complete the legal entity name, registered address, grievance contact and legal review before public release.

## Data Safety preparation — not a final declaration

Potential data types visible in the current product flows include account name, email, phone number, wedding city/date, guest estimate, budget, enquiry messages, vendor business details and vendor portfolio content. The city is user-entered wedding information; do not declare precise device location unless the shipped app actually collects it. Budget ranges are not payment-card or bank-account details.

Confirm the final SDK/network behavior, analytics configuration, email provider, file uploads, account deletion and retention rules before answering Google Play's Data Safety form. Do not claim that data is never shared: customer enquiry information can be shared with relevant vendors after explicit customer opt-in.

## Release gate

Do not create or publish a signed AAB until the package ID, signing key, Digital Asset Links fingerprint, legal policy URLs and Play Console ownership are confirmed. Do not submit to production until the required testing and owner approvals are complete.
