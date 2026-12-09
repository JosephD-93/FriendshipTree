package io.github.josephd93.friendshiptree;

import java.util.regex.Pattern;
import java.util.regex.Matcher;

/** Conservative parser for English Wallet purchase notifications. Never returns raw text or amounts. */
final class WalletMerchantParser {
    private static final String AMOUNT = "(?:£|GBP\\s*)\\s*\\d{1,7}(?:[,.]\\d{2})?";
    private static final Pattern PURCHASE = Pattern.compile("^(?:(?:you\\s+)?paid\\s+|payment\\s+of\\s+|purchase\\s+of\\s+)?"+AMOUNT+"\\s+at\\s+(.+)$", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAID_AT = Pattern.compile("^(?:you\\s+)?paid\\s+at\\s+(.+)$", Pattern.CASE_INSENSITIVE);
    // Wallet can put the merchant in the title and the amount/card label in the body.
    // The body is only used to recognise a payment format; none of it is returned.
    private static final Pattern MERCHANT_TITLE_BODY = Pattern.compile("^(?:(?:you\\s+)?paid\\s+)?"+AMOUNT+"(?:\\s*(?:[•·–—|,]|\\n)\\s*.+|\\s+(?:with|using|on|via)\\s+.+|\\s+(?:visa|mastercard|amex|card)\\b.*)?$", Pattern.CASE_INSENSITIVE|Pattern.DOTALL);
    private static final Pattern NON_PURCHASE = Pattern.compile("(?i)\\b(balance|cashback|rewards?|top[ -]?up|authori[sz]ation|preauthori[sz]ation|request|requested|reminder|due|limit|expired|alert|fee|chargeback)\\b");
    private static final Pattern SAFE = Pattern.compile("^[\\p{L}][\\p{L}\\p{M} &'’.,()\\-]{1,79}$");
    private static final Pattern UNSAFE = Pattern.compile("(?i)\\b(online|declined|failed|refund|refunded|pending|cancelled|canceled|reversed|card|visa|mastercard|balance|verification|code|otp|ending|transaction|payment|purchase|google wallet|google pay|account|test)\\b");
    static String merchant(String title, String body) {
        title=title==null?"":title.trim(); body=body==null?"":body.trim();
        if(title.length()>180||body.length()>180)return null;
        if(Pattern.compile("(?i)\\b(online|declined|failed|refund|refunded|pending|cancelled|canceled|reversed|verification|otp)\\b").matcher(title+" "+body).find())return null;
        for(String candidate:new String[]{title,body,title+" "+body}){
            Matcher m=PURCHASE.matcher(candidate); if(!m.matches())m=PAID_AT.matcher(candidate);
            if(!m.matches())continue;
            String name=m.group(1).trim().replaceAll("\\s+"," ");
            if(SAFE.matcher(name).matches()&&!UNSAFE.matcher(name).find())return name;
        }
        if(MERCHANT_TITLE_BODY.matcher(body).matches()&&!NON_PURCHASE.matcher(title+" "+body).find()){
            String name=title.replaceAll("\\s+"," ");
            if(SAFE.matcher(name).matches()&&!UNSAFE.matcher(name).find())return name;
        }
        return null;
    }
}
