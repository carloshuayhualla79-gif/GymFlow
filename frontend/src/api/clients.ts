import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import api from "@/api/axios";
import type { Client, ClientStatus, Paginated } from "@/types/client";

// Campos editables del formulario de cliente.
export interface ClientFormData {
  first_name: string;
  last_name: string;
  document_type: string;
  document_number: string;
  birth_date: string | null;
  phone: string;
  email: string;
  status: ClientStatus;
  notes: string;
  photo_url: string;
}

export interface ClientsParams {
  search?: string;
  status?: ClientStatus | "";
  page?: number;
  page_size?: number;
}

export const clientKeys = {
  all: ["clients"] as const,
  list: (params: ClientsParams) => ["clients", "list", params] as const,
  detail: (id: string) => ["clients", "detail", id] as const,
};

async function fetchClients(params: ClientsParams): Promise<Paginated<Client>> {
  const { data } = await api.get<Paginated<Client>>("/clients/", {
    params: {
      search: params.search || undefined,
      status: params.status || undefined,
      page: params.page,
      page_size: params.page_size,
    },
  });
  return data;
}

export function useClients(params: ClientsParams) {
  return useQuery({
    queryKey: clientKeys.list(params),
    queryFn: () => fetchClients(params),
    placeholderData: keepPreviousData,
  });
}

async function fetchClient(id: string): Promise<Client> {
  const { data } = await api.get<Client>(`/clients/${id}/`);
  return data;
}

export function useClient(id: string | undefined) {
  return useQuery({
    queryKey: clientKeys.detail(id ?? ""),
    queryFn: () => fetchClient(id!),
    enabled: !!id,
  });
}

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ClientFormData) => {
      const { data } = await api.post<Client>("/clients/", payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: clientKeys.all });
    },
  });
}

export function useUpdateClient(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ClientFormData) => {
      const { data } = await api.patch<Client>(`/clients/${id}/`, payload);
      return data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: clientKeys.all });
      qc.setQueryData(clientKeys.detail(id), data);
    },
  });
}
