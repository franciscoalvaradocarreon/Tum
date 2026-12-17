package com.tum.issue;

public enum Status {
    backlog,
    todo,
    progress,
    review,
    done,
    implemented;

    public boolean isCompleted() {
        return this == done || this == implemented;
    }
}
