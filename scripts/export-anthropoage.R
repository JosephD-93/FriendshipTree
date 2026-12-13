# Developer-only export: run with the official AnthropoAgeR package and jsonlite
# installed from a reviewed, pinned upstream revision. Does not read personal data.
# Source: https://github.com/oyaxbell/AnthropoAgeR
# Published method: https://doi.org/10.1111/acel.13756
# Exact re-expression of the fitted model in ordinary log-BMI polynomial terms.
# The result must be checked against the upstream calculator before shipping.
if (!requireNamespace("AnthropoAgeR", quietly=TRUE) ||
    !requireNamespace("jsonlite", quietly=TRUE)) {
  stop("Install the reviewed AnthropoAgeR and jsonlite packages before exporting.")
}
suppressPackageStartupMessages(library(flexsurv))
groups <- c("White", "Black", "Mexican-American", "Other")
sexes <- c("Men", "Women")
evaluate <- function(g, sex, group) {
  AnthropoAgeR::s_anthropoage(
    Age=g$age, Sex=rep(sex,nrow(g)), Height=g$height,
    Weight=g$bmi*g$height^2, Waist=g$whr*g$height*100,
    Ethnicity=rep(group,nrow(g)))
}
train <- expand.grid(age=c(25,45,65,80), bmi=c(18.5,22,26,32,39),
                     whr=c(.4,.5,.65), height=1.7)
holdout <- expand.grid(age=c(20,32,52,71,83), bmi=c(19.3,23.1,28.4,35.8),
                       whr=c(.43,.49,.57,.67), height=c(1.55,1.82))
out <- list()
for (sex in sexes) {
  out[[sex]] <- list()
  for (group in groups) {
    train$result <- evaluate(train,sex,group)
    fit <- lm(result ~ age + log(bmi) + I(log(bmi)^2) + I(whr^(1/3)), data=train)
    actual <- evaluate(holdout,sex,group)
    predicted <- predict(fit,newdata=holdout)
    err <- max(abs(predicted-actual))
    if (any(!is.finite(coef(fit))) || !is.finite(err) || err>1e-6)
      stop(paste("Export failed independent validation:",sex,group,err))
    out[[sex]][[group]] <- list(
      coefficients=as.list(coef(fit)), maxHoldoutError=err,
      fixtures=lapply(seq_len(nrow(holdout)),function(i)
        c(as.list(holdout[i,]),list(expected=actual[i]))))
  }
}
cat(jsonlite::toJSON(list(packageVersion=as.character(utils::packageVersion("AnthropoAgeR")),
                         models=out),auto_unbox=TRUE,digits=16,pretty=TRUE))
