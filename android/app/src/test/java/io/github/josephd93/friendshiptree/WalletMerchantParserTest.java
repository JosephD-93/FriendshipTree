package io.github.josephd93.friendshiptree;
import org.junit.Test;
import static org.junit.Assert.*;
public class WalletMerchantParserTest {
 @Test public void extractsMerchantOnly(){
  assertEquals("Tesco",WalletMerchantParser.merchant("£4.50 at Tesco",null));
  assertEquals("Aldi",WalletMerchantParser.merchant("£12.34","at Aldi"));
  assertEquals("Marks & Spencer",WalletMerchantParser.merchant("You paid £5.00 at Marks & Spencer",""));
 }
 @Test public void rejectsUnknownSensitiveOrUnsuccessfulMessages(){
  assertNull(WalletMerchantParser.merchant("Payment declined","£4.50 at Tesco"));
  assertNull(WalletMerchantParser.merchant("£4.50 at Tesco","Online payment"));
  assertNull(WalletMerchantParser.merchant("£4.50 at Card ending 1234",""));
  assertNull(WalletMerchantParser.merchant("Verification code","123456"));
  assertNull(WalletMerchantParser.merchant("£4.50 at Tesco 1234",""));
  assertNull(WalletMerchantParser.merchant("New transaction","Open Wallet for details"));
 }
 @Test public void recognisesMerchantTitleAndPaymentBody(){
  assertEquals("TESCO Stores",WalletMerchantParser.merchant("TESCO Stores","£7.45 • Visa •••• 1234"));
  assertEquals("Sarah's Cafe",WalletMerchantParser.merchant("Sarah's Cafe","£3.20 with a debit card"));
  assertEquals("Tesco",WalletMerchantParser.merchant("Tesco","£4.50"));
  assertEquals("Tesco",WalletMerchantParser.merchant("Tesco","£4.50\nVisa ending 1234"));
  assertEquals("Tesco",WalletMerchantParser.merchant("Tesco","£4.50 Mastercard"));
 }
 @Test public void merchantTitleFormatDoesNotAcceptUnsuccessfulOrSensitiveAlerts(){
  assertNull(WalletMerchantParser.merchant("Tesco","£4.50 • Payment declined"));
  assertNull(WalletMerchantParser.merchant("Tesco","£4.50 • Refund"));
  assertNull(WalletMerchantParser.merchant("Tesco","£4.50 • Online payment"));
  assertNull(WalletMerchantParser.merchant("Tesco","£4.50 • Pending"));
  assertNull(WalletMerchantParser.merchant("Tesco","£4.50 • Cashback"));
  assertNull(WalletMerchantParser.merchant("Google Wallet","£4.50 • Visa"));
  assertNull(WalletMerchantParser.merchant("Card ending 1234","£4.50"));
  assertNull(WalletMerchantParser.merchant("Tesco","Open Wallet for details"));
  assertNull(WalletMerchantParser.merchant("Tesco","£4.50 available balance"));
 }
}
