package com.kuwy.ocr.dto;

import java.util.ArrayList;
import java.util.List;

public class KycPacketCheckRequest {
    private List<Long> documentIds = new ArrayList<>();

    public KycPacketCheckRequest() {
    }

    public KycPacketCheckRequest(List<Long> documentIds) {
        this.documentIds = documentIds != null ? documentIds : new ArrayList<>();
    }

    public List<Long> getDocumentIds() {
        return documentIds;
    }

    public void setDocumentIds(List<Long> documentIds) {
        this.documentIds = documentIds != null ? documentIds : new ArrayList<>();
    }
}
