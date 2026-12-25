package com.tum.crm;

public enum CrmOpportunityStage {
    nuevo(10),
    calificado(25),
    propuesta(50),
    negociacion(75),
    ganada(100),
    perdida(0);

    private final int defaultProbability;

    CrmOpportunityStage(int defaultProbability) {
        this.defaultProbability = defaultProbability;
    }

    public int defaultProbability() {
        return defaultProbability;
    }
}
