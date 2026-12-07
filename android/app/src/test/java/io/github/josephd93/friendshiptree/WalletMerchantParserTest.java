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
}