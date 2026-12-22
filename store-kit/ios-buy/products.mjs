// The products of Xcode's test store as they are in App Store Connect: Evpark Plus, yearly (first week free) and monthly. node products.mjs OUT.storekit
import { writeFileSync } from 'node:fs';
const plan = (n, id, price, period, name, text, offer) => ({ adHocOffers: [], codeOffers: [], displayPrice: price, familyShareable: false, groupNumber: n, internalID: '2000001' + n, introductoryOffer: offer,
  localizations: [{ description: text, displayName: name, locale: 'en_US' }], productID: id, recurringSubscriptionPeriod: period, referenceName: name, subscriptionGroupID: '20000001', type: 'RecurringSubscription' });
writeFileSync(process.argv[2], JSON.stringify({ identifier: 'EVPARK01', nonRenewingSubscriptions: [], products: [], settings: { _failTransactionsEnabled: false, _locale: 'en_US', _storefront: 'USA', _storeKitErrors: [] },
  subscriptionGroups: [{ id: '20000001', localizations: [], name: 'Evpark Plus', subscriptions: [
    plan(1, 'evpark_plus_yearly', '24.99', 'P1Y', 'Evpark Plus Yearly', 'Charging plans and alerts', { internalID: '20000021', numberOfPeriods: 1, paymentMode: 'free', subscriptionPeriod: 'P1W' }),
    plan(2, 'evpark_plus_monthly', '2.99', 'P1M', 'Evpark Plus Monthly', 'Charging plans and alerts', null)] }], version: { major: 3, minor: 0 } }, null, 2) + '\n');
